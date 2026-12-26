import { spawnSync } from "node:child_process";
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const scriptRoot = fileURLToPath(new URL("../", import.meta.url));
const redirects = ["GIT_DIR", "GIT_WORK_TREE", "GIT_COMMON_DIR", "GIT_INDEX_FILE",
  "GIT_OBJECT_DIRECTORY", "GIT_ALTERNATE_OBJECT_DIRECTORIES", "GIT_NAMESPACE"];

// A common Git directory alone cannot distinguish two linked checkouts.
export function checkedRoot(assigned = scriptRoot) {
  try {
    if (!isAbsolute(assigned) || redirects.some(key => Object.hasOwn(process.env, key))) return null;
    const root = realpathSync(assigned);
    const subdir = relative(root, realpathSync(process.cwd()));
    if (root !== realpathSync(scriptRoot) || subdir === ".." || subdir.startsWith(".." + sep) || isAbsolute(subdir)) return null;

    const marker = join(root, ".git");
    const kind = lstatSync(marker);
    if (!kind.isFile() && !kind.isDirectory()) return null;
    const result = spawnSync("git", ["rev-parse", "--show-toplevel", "--absolute-git-dir"], { encoding: "utf8" });
    if (result.status !== 0 || result.stderr || result.error) return null;
    const lines = result.stdout.replace(/\n$/, "").split("\n");
    if (lines.length !== 2 || realpathSync(lines[0]) !== root) return null;

    const gitDir = realpathSync(lines[1]);
    if (kind.isDirectory()) return gitDir === marker ? root : null;
    // A copied .git pointer can still pass --show-toplevel. Verify its reverse link.
    const back = readFileSync(join(gitDir, "gitdir"), "utf8").replace(/\n$/, "");
    return realpathSync(resolve(gitDir, back)) === marker ? root : null;
  } catch {
    return null;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  if (process.argv.length === 3 && checkedRoot(process.argv[2])) {
    console.log("Assigned checkout verified. This check grants no permissions.");
  } else {
    console.error("Stop. Cannot verify the assigned checkout. Never retry a denied Git operation.");
    process.exitCode = 2;
  }
}
