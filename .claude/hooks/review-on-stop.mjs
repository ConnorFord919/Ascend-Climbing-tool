// Stop hook: when Claude finishes a turn with uncommitted code changes that
// have not been checked yet, block the stop and tell Claude to run the
// unit-tester subagent (if app code changed) and then the read-only
// code-reviewer subagent.
//
// Hashes of the changed app code and of all changed code are saved in
// .claude/.last-review (git-ignored), so the same changes are only sent once.
// When stop_hook_active is set, Claude is already continuing because of this
// hook: save the hashes again, so the tests and fixes just made don't trigger
// it next turn, and let it stop.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isTestFile } from "./testFiles.mjs";

const CODE_FILE = /\.(cs|csproj|ts|tsx|css|html)$/i;
const TESTABLE = /\.(cs|csproj|ts|tsx)$/i;
const IGNORED = /(^|\/)(Migrations|node_modules|bin|obj|dist)\//;

const input = JSON.parse(readFileSync(0, "utf8") || "{}");

const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" });

// Changed (modified, added, renamed or untracked) code files; deletions are skipped.
const changed = git("status", "--porcelain", "--untracked-files=all")
  .split("\n")
  .filter((line) => line.length > 3 && !line.startsWith(" D") && !line.startsWith("D "))
  .map((line) => line.slice(3).split(" -> ").pop().replace(/^"|"$/g, ""))
  .filter((file) => CODE_FILE.test(file) && !IGNORED.test(file));

if (changed.length === 0) process.exit(0);

const digest = (files) => {
  const hash = createHash("sha256");
  for (const file of files) {
    hash.update(file);
    const full = join(root, file);
    if (existsSync(full)) hash.update(readFileSync(full));
  }
  return hash.digest("hex");
};

changed.sort();
const appCode = changed.filter((file) => TESTABLE.test(file) && !isTestFile(file));
const state = { tested: digest(appCode), reviewed: digest(changed) };

const stateFile = join(root, ".claude", ".last-review");
let last = {};
try {
  last = JSON.parse(readFileSync(stateFile, "utf8"));
} catch {
  // No saved state yet, or it is in the old format.
}
writeFileSync(stateFile, JSON.stringify(state));

if (input.stop_hook_active || last.reviewed === state.reviewed) process.exit(0);

const list = (files) => files.map((f) => `- ${f}`).join("\n");
const steps = [];
if (appCode.length > 0 && last.tested !== state.tested) {
  steps.push(
    "Run the unit-tester subagent (subagent_type \"unit-tester\") on these files, unless it has " +
      "already tested them as they are now. Tell it what the change was for and whether the feature " +
      "is complete or in progress. Don't write the tests yourself. Fix any app bugs it reports, " +
      "then have it run the tests again:\n" + list(appCode),
  );
}
steps.push(
  "Run the code-reviewer subagent (subagent_type \"code-reviewer\") on these files and any tests " +
    "just added, unless it has already reviewed them as they are now. Tell it what the change was " +
    "for. Fix each real finding or explain why it is dismissed. If a fix changes app behaviour, " +
    "have the unit-tester check it again:\n" + list(changed),
);

console.log(JSON.stringify({
  decision: "block",
  reason:
    "Code changed and has not been checked. Do these in order, then report the outcome to the user.\n\n" +
    steps.map((step, i) => `${i + 1}. ${step}`).join("\n\n"),
}));
