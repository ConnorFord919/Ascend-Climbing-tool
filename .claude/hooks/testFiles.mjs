// What counts as test code. Shared by review-on-stop.mjs and test-files-only.mjs.
// Takes a path relative to the repo root, with forward slashes.

export const isTestFile = (file) =>
  /^backend\.Tests\//i.test(file) ||
  /^frontend\/src\/test\//i.test(file) ||
  /^frontend\/src\/.+\.test\.tsx?$/i.test(file);
