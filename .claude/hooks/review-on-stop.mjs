// Stop hook: when Claude finishes a turn with uncommitted code changes that
// have not been reviewed yet, block the stop and tell Claude to run the
// read-only code-reviewer subagent on them.
//
// A hash of the changed code is saved in .claude/.last-review (git-ignored),
// so the same set of changes is only sent for review once. stop_hook_active
// stops it looping when Claude is already continuing because of this hook.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const CODE_FILE = /\.(cs|csproj|ts|tsx|css|html)$/i;
const IGNORED = /(^|\/)(Migrations|node_modules|bin|obj|dist)\//;

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
if (input.stop_hook_active) process.exit(0);

const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" });

// Changed (modified, added, renamed or untracked) code files; deletions are skipped.
const changed = git("status", "--porcelain", "--untracked-files=all")
  .split("\n")
  .filter((line) => line.length > 3 && !line.startsWith(" D") && !line.startsWith("D "))
  .map((line) => line.slice(3).split(" -> ").pop().replace(/^"|"$/g, ""))
  .filter((file) => CODE_FILE.test(file) && !IGNORED.test(file));

if (changed.length === 0) process.exit(0);

const hash = createHash("sha256");
for (const file of changed.sort()) {
  hash.update(file);
  const full = join(root, file);
  if (existsSync(full)) hash.update(readFileSync(full));
}
const digest = hash.digest("hex");

const stateFile = join(root, ".claude", ".last-review");
if (existsSync(stateFile) && readFileSync(stateFile, "utf8").trim() === digest) process.exit(0);
writeFileSync(stateFile, digest);

console.log(JSON.stringify({
  decision: "block",
  reason:
    "Code changed this turn and has not been reviewed. Run the code-reviewer subagent " +
    "(subagent_type \"code-reviewer\") on these files, telling it what the change was for:\n" +
    changed.map((f) => `- ${f}`).join("\n") +
    "\nThen fix each real finding or explain why it is dismissed, and report the outcome to the user.",
}));
