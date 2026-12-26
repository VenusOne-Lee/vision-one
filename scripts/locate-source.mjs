import { spawnSync } from "node:child_process";
import { lstatSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { checkedRoot } from "./check-worktree.mjs";

// Each root has its own allowlist. Git expands these patterns, never the shell.
const roots = {
  "App/Sources": "swift",
  "Sources": "swift",
  "Tests": "swift",
  "scripts": "py sh"
};
const paths = Object.entries(roots).flatMap(([root, extensions]) =>
  extensions.split(" ").map(extension => ":(glob)" + root + "/**/*." + extension));

function stop(reason) {
  console.error("Stop. " + reason);
  process.exit(2);
}
const args = process.argv.slice(2);
const byPath = args[0] === "--path";
const needle = args[byPath ? 1 : 0];
if (!needle?.trim() || /[\r\n]/.test(needle) || args.length !== (byPath ? 2 : 1)) {
  stop("Pass a single quoted literal or --path followed by a filename fragment.");
}
const cwd = checkedRoot();
if (!cwd || Object.hasOwn(process.env, "GIT_LITERAL_PATHSPECS")) {
  stop("Cannot verify the assigned checkout and path settings. Do not retry a refused Git operation.");
}
const options = { cwd, encoding: "utf8", maxBuffer: 8 * 1024 * 1024 };
if (byPath) {
  const list = spawnSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard",
    "--", ...paths], options);
  if (list.error || list.status !== 0 || list.stderr) stop("File discovery failed. Do not retry a denied operation.");
  try {
    // The index can still list a deleted file. Exclude it and links outside the checkout.
    const names = new Set();
    for (const name of list.stdout.split("\0")) {
      if (!name.includes(needle)) continue;
      const file = join(cwd, name);
      if (lstatSync(file, { throwIfNoEntry: false })?.isFile() && realpathSync(file) === file) names.add(name);
    }
    console.log(JSON.stringify([...names].sort()));
  } catch {
    stop("Cannot verify a source path.");
  }
} else {
  const result = spawnSync("git", [
    "grep", "--untracked", "--exclude-standard", "--no-textconv",
    "--no-column", "--no-heading", "--no-break", "--no-color",
    "-I", "-z", "-n", "-F", "-e", needle, "--", ...paths,
  ], options);

  if (result.error || ![0, 1].includes(result.status) || result.stderr) {
    console.error("Stop. Source lookup failed. Do not retry a denied operation.");
    process.exit(2);
  }

  // -z separates the path and line number even when paths contain colons.
  // Return locations only. A line can contain multiple candidate edits.
  const hits = [];
  const row = /([^\0]+)\0(\d+)\0([^\n]*)\n/gy;
  let offset = 0;
  for (let match; (match = row.exec(result.stdout));) {
    const [, path, line, text] = match;
    hits.push({ path, line: Number(line), occurrences: text.split(needle).length - 1 });
    offset = row.lastIndex;
  }
  if (offset !== result.stdout.length || (result.status === 0 && !hits.length)) {
    console.error("Stop. Unexpected git grep output.");
    process.exit(2);
  }
  console.log(JSON.stringify(hits));
}
