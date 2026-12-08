import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { prepareDemo } from "../dev/prepare-demo.mjs";
import yaml from "../dev/site/node_modules/js-yaml/index.js";

test("deployed modes disable developer assets and select the target CDN policy", (t) => {
  const configPath = new URL("../dev/site/_config.redefine.yml", import.meta.url);
  const original = fs.readFileSync(configPath, "utf8");
  t.after(() => fs.writeFileSync(configPath, original));
  for (const [mode, cdn] of [["preview", false], ["production", true]]) {
    const result = spawnSync(process.execPath, ["dev/site-mode.mjs", mode], {
      cwd: new URL("../", import.meta.url),
      encoding: "utf8",
    });
    assert.equal(result.status, 0, result.stderr);
    const config = yaml.load(fs.readFileSync(configPath, "utf8"));
    assert.equal(config.developer.enable, false);
    assert.equal(config.cdn.enable, cdn);
  }
});

test("demo packaging copies multipage output without artifact-controlled platform files", (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "redefine-deploy-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const source = path.join(directory, "public");
  const output = path.join(directory, "static");
  fs.mkdirSync(path.join(source, "posts"), { recursive: true });
  fs.writeFileSync(path.join(source, "posts/index.html"), "post");
  fs.writeFileSync(path.join(source, "404.html"), "not found");
  fs.writeFileSync(path.join(source, "_headers"), "untrusted headers");
  fs.writeFileSync(path.join(source, "_redirects"), "untrusted redirects");
  fs.writeFileSync(path.join(source, ".assetsignore"), "*");
  prepareDemo(source, output);
  assert.equal(fs.readFileSync(path.join(output, "posts/index.html"), "utf8"), "post");
  assert.equal(fs.readFileSync(path.join(output, "404.html"), "utf8"), "not found");
  for (const file of ["_headers", "_redirects", ".assetsignore"]) {
    assert.equal(fs.existsSync(path.join(output, file)), false);
  }
  fs.symlinkSync(path.join(source, "404.html"), path.join(source, "link"));
  assert.throws(() => prepareDemo(source, output), /only regular files/);
});
