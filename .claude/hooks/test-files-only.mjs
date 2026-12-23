// PreToolUse hook for the unit-tester agent (set in its frontmatter): blocks
// Edit and Write on anything that is not test code. Exit code 2 refuses the
// call and shows the message to the agent.

import { readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isTestFile } from "./testFiles.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

let file = "";
try {
  const input = JSON.parse(readFileSync(0, "utf8"));
  file = relative(root, resolve(root, input.tool_input.file_path)).replaceAll("\\", "/");
} catch {
  // Unreadable input: file stays empty, so the edit is refused below.
}

if (!isTestFile(file)) {
  console.error(
    `Blocked: "${file}" is not test code. Only edit backend.Tests/, frontend/src/**/*.test.ts(x) ` +
      "and frontend/src/test/. Report problems in app code instead of fixing them.",
  );
  process.exit(2);
}
