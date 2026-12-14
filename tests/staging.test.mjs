import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../.github/scripts/staging-paths.sh", import.meta.url));

function repository(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "redefine-staging-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const git = (...args) =>
    execFileSync("git", args, { cwd: directory, encoding: "utf8" }).trim();
  git("init", "-q");
  git("config", "user.name", "Staging test");
  git("config", "user.email", "staging@example.invalid");
  git("commit", "--allow-empty", "-qm", "base");
  return {
    git,
    commit(file, content = "change") {
      const target = path.join(directory, file);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, content);
      git("add", file);
      git("commit", "-qm", "change");
      return git("rev-parse", "HEAD");
    },
    services(before, after) {
      const output = execFileSync("bash", [script, before, after], {
        cwd: directory,
        encoding: "utf8",
        env: { ...process.env, RUNNER_TEMP: directory },
        stdio: ["ignore", "pipe", "pipe"],
      });
      return Object.fromEntries(output.trim().split("\n").map(line => line.split("=")));
    },
  };
}

test("staging routes changed paths by service, including actions and unusual filenames", (t) => {
  const repo = repository(t);
  let before = repo.git("rev-parse", "HEAD");
  for (const [file, demo, docs] of [
    ["languages/en.yml", "true", "false"],
    ["source/assets/logo.svg", "true", "false"],
    [".github/actions/build-demo/action.yml", "true", "false"],
    [".github/actions/build-docs/action.yml", "false", "true"],
    ["docs/content/space and\nnewline.mdx", "false", "true"],
    ["package.json", "true", "true"],
    ["pnpm-lock.yaml", "true", "true"],
    ["pnpm-workspace.yaml", "true", "true"],
    [".github/scripts/staging-paths.sh", "true", "true"],
    ["README.md", "false", "false"],
    ["CONTRIBUTING.md", "false", "false"],
    ["tests/example.test.mjs", "false", "false"],
    [".github/actions/unrelated/action.yml", "false", "false"],
  ]) {
    const after = repo.commit(file);
    assert.deepEqual(repo.services(before, after), { demo, docs }, file);
    before = after;
  }
  repo.git("rm", "languages/en.yml");
  repo.git("commit", "-qm", "delete language");
  assert.deepEqual(repo.services(before, "HEAD"), { demo: "true", docs: "false" });
  assert.throws(() => repo.services("missing-commit", "HEAD"), /Command failed/);
});

test("staging detects superseded output per service across multiple pushes", (t) => {
  const repo = repository(t);
  const base = repo.git("rev-parse", "HEAD");
  const oldDocs = repo.commit("docs/page.mdx", "old docs");
  const newerDemo = repo.commit("source/js/main.js");
  assert.deepEqual(repo.services(oldDocs, newerDemo), { demo: "true", docs: "false" });
  const newDocs = repo.commit("docs/page.mdx", "new docs");
  assert.deepEqual(repo.services(oldDocs, newDocs), { demo: "true", docs: "true" });
  assert.deepEqual(repo.services(newDocs, newDocs), { demo: "false", docs: "false" });
  assert.deepEqual(repo.services(base, newDocs), { demo: "true", docs: "true" });
  assert.deepEqual(repo.services("0".repeat(40), newDocs), { demo: "true", docs: "true" });
});
