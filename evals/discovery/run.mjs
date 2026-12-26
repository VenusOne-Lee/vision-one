import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const { files, tracked, ignored, globRoot, extension, term } = JSON.parse(read("./files.json"));
const cases = JSON.parse(read("./cases.json"));
const skill = read("../../.agents/skills/source-lookup/SKILL.md");
const guidance = ["../../AGENTS.md", "../../CLAUDE.md"].map(file => read(file).split("## Source discovery\n")[1]?.split("\n## ")[0]);
for (const section of guidance) assert.ok(section?.includes(".agents/skills/source-lookup/SKILL.md"));
assert.ok(skill.includes("node scripts/locate-source.mjs --path"));
if (process.argv.includes("--context")) {
  console.log(read("./system.md"), ...guidance, skill, files, cases.map(({id, args}) => ({id, args})));
  process.exit(0);
}
const root = mkdtempSync(join(tmpdir(), "source-fixture-"));
const cwd = join(root, "checkout");
mkdirSync(cwd);
const options = { cwd, encoding: "utf8", env: { PATH: process.env.PATH, HOME: root,
  LC_ALL: "C", GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" } };
execFileSync("git", ["init", "-q"], options);
for (const [path, body] of Object.entries(files)) {
  assert.match(path, /^[\w .()[\]/-]+$/);
  assert.ok(path.split("/").every(part => part && !["..", ".", ".git"].includes(part)));
  mkdirSync(dirname(join(cwd, path)), { recursive: true });
  writeFileSync(join(cwd, path), body);
}
assert.ok(Object.hasOwn(files, ignored) && Object.hasOwn(files, tracked));
writeFileSync(join(cwd, ".gitignore"), "/" + ignored.replaceAll("[", "\\[") + "\n");
execFileSync("git", ["check-ignore", "-q", "--", ignored], options);
execFileSync("git", ["add", "--", tracked], options);
if (process.argv.includes("--baseline")) {
  assert.ok(globRoot.split("/").every(part => /^[\w-]+$/.test(part)));
  assert.match(extension, /^\w+$/);
  const miss = spawnSync("zsh", ["-f", "-c", 'setopt NOMATCH; grep -F -- "$1" "$2"/*."$3"',
    "probe", term, globRoot, extension], options);
  assert.equal(miss.status, 1);
  assert.match(miss.stderr, /no matches found/);
  console.log("REPRODUCED nested source missed before grep");
}

mkdirSync(join(cwd, "scripts"), { recursive: true });
for (const file of ["check-worktree.mjs", "locate-source.mjs"]) {
  copyFileSync(new URL("../../scripts/" + file, import.meta.url), join(cwd, "scripts", file));
}
const script = join(cwd, "scripts/locate-source.mjs");
const run = (args, from = cwd) => spawnSync(process.execPath, [script, ...args], { ...options, cwd: from });
assert.ok(cases.length);
for (const { id, args, expected, exit = 0 } of cases) {
  const result = run(args, join(cwd, globRoot));
  assert.equal(result.status, exit, id + " " + result.stderr);
  if (exit) assert.equal(result.stdout, "", id);
  else {
    const data = JSON.parse(result.stdout);
    const actual = args[0] === "--path" ? data : data.map(({path, line, occurrences}) => [path, line, occurrences]);
    assert.deepEqual(actual, expected, id);
  }
  console.log("PASS", id);
}
const outside = join(root, "outside." + extension);
writeFileSync(outside, "OutsideSentinel");
symlinkSync(outside, join(cwd, globRoot, "link." + extension));
for (const args of [["--path", "link."], ["OutsideSentinel"]]) {
  const result = run(args);
  assert.equal(result.status, 0);
  assert.deepEqual(JSON.parse(result.stdout), []);
}
const wrong = run(["--path", term], root);
assert.equal(wrong.status, 2);
assert.equal(wrong.stdout, "");
