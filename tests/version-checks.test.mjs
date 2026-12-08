import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const { version } = require("../package.json");
const welcomePath = new URL("../scripts/events/welcome.js", import.meta.url);
const welcomeSource = fs.readFileSync(welcomePath, "utf8");
const welcomeRequire = createRequire(welcomePath);

function loadChecks({ cdn = { enable: false }, installed = version, respond } = {}) {
  const calls = [];
  const logs = [];
  const timers = new Map();
  let ready;
  const hexo = {
    theme: { config: { cdn } },
    on(event, callback) {
      assert.equal(event, "ready");
      ready = callback;
    },
    log: Object.fromEntries(["info", "warn"].map((level) => [
      level, (...args) => logs.push([level, args.join(" ")]),
    ])),
  };
  const transport = {
    request(url, options, callback) {
      const req = new EventEmitter();
      req.destroy = (error) => {
        req.destroyed = true;
        req.emit("error", error);
      };
      req.end = () => queueMicrotask(() => {
        const call = { url, method: options.method, req };
        calls.push(call);
        const result = respond?.(call) ?? { body: JSON.stringify({ version: "2.10.0" }) };
        if (result.error) return req.emit("error", new Error(result.error));
        if (result.stall === "headers") return;
        const response = new EventEmitter();
        response.statusCode = result.status ?? 200;
        response.setEncoding = () => {};
        callback(response);
        if (result.stall === "body") return;
        if (result.bodyError) return response.emit("error", new Error(result.bodyError));
        response.emit("data", result.body ?? "");
        response.emit("end");
      });
      return req;
    },
  };
  vm.runInNewContext(welcomeSource, {
    hexo,
    URL,
    setTimeout(callback, delay) {
      assert.ok(delay > 0 && delay <= 10000);
      const timer = {};
      timers.set(timer, callback);
      return timer;
    },
    clearTimeout(timer) { timers.delete(timer); },
    require(name) {
      if (name === "http" || name === "https") return transport;
      if (name === "../../package.json") return { version: installed };
      return welcomeRequire(name);
    },
  }, { filename: welcomePath.pathname });
  return { ready, calls, logs, timers, hexo };
}

const messages = (checks) => checks.logs.map(([, message]) => message).join("\n");

test("npm latest is compared semantically, including prereleases", async () => {
  for (const [installed, latest, outdated] of [
    ["2.9.0", "2.10.0", true],
    ["2.10.0", "2.9.0", false],
    ["2.10.0-rc.1", "2.10.0", true],
    ["2.10.0", "2.10.0-rc.1", false],
    ["2.10.0", "2.10.0", false],
  ]) {
    const checks = loadChecks({
      installed,
      respond: () => ({ body: JSON.stringify({ version: latest }) }),
    });
    await checks.ready();
    assert.deepEqual(checks.calls.map(({ url, method }) => ({ url, method })), [
      { url: "https://registry.npmjs.org/hexo-theme-redefine/latest", method: "GET" },
    ]);
    assert.equal(messages(checks).includes("is outdated"), outdated);
    assert.match(messages(checks), new RegExp(`latest v${latest.replaceAll(".", "\\.")}`));
    assert.equal(checks.timers.size, 0);
  }
});

test("npm failures are informational and do not suppress configured CDN checks", async () => {
  for (const failure of [
    { error: "offline" },
    { status: 503 },
    { body: "not json" },
    { body: '{"version":"next"}' },
    { body: '{"version":null}' },
    { bodyError: "connection reset" },
  ]) {
    const cdn = { enable: true, provider: "jsdelivr" };
    const checks = loadChecks({
      cdn,
      respond: ({ method }) => method === "GET" ? failure : { status: 200 },
    });
    await checks.ready();
    assert.match(messages(checks), /Check latest version failed/);
    assert.doesNotMatch(messages(checks), /is outdated/);
    assert.equal(checks.calls.length, 3);
    assert.deepEqual(checks.calls.slice(1).map(({ url, method }) => ({ url, method })), [
      { url: `https://cdn.jsdelivr.net/npm/hexo-theme-redefine@${version}/source/js/build/main.js`, method: "HEAD" },
      { url: `https://cdn.jsdelivr.net/npm/hexo-theme-redefine@${version}/source/css/build/theme.css`, method: "HEAD" },
    ]);
    assert.equal(checks.logs.filter(([, text]) => text.includes("available from this build machine")).length, 2);
    assert.deepEqual(cdn, { enable: true, provider: "jsdelivr" });
    assert.equal(checks.timers.size, 0);
  }
});

test("CDN results distinguish missing entries from unknown failures", async () => {
  for (const [result, expected] of [
    [{ status: 404 }, "missing (HTTP 404)"],
    [{ status: 410 }, "missing (HTTP 410)"],
    [{ status: 503 }, "unknown (HTTP 503)"],
    [{ status: 302 }, "unknown (HTTP 302)"],
    [{ error: "offline" }, "unknown (offline)"],
  ]) {
    const checks = loadChecks({
      cdn: { enable: true, provider: "unpkg" },
      respond: ({ method }) => method === "HEAD" ? result : undefined,
    });
    await checks.ready();
    assert.equal(checks.calls.length, 3);
    const entries = checks.logs.filter(([, text]) => text.includes("Configured CDN entry"));
    assert.equal(entries.length, 2);
    assert.ok(entries.every(([level, text]) => level === "warn" && text.includes(expected)));
  }
});

test("absolute deadlines destroy stalled requests without retries", async () => {
  for (const stall of ["headers", "body"]) {
    const checks = loadChecks({
      cdn: { enable: false },
      respond: () => ({ stall }),
    });
    const done = checks.ready();
    await new Promise(queueMicrotask);
    for (const expire of checks.timers.values()) expire();
    await done;
    assert.equal(checks.calls.length, 1);
    assert.equal(checks.calls[0].req.destroyed, true);
    assert.match(messages(checks), /Check latest version failed:.*timed out/);
    assert.equal(checks.timers.size, 0);
  }

  const checks = loadChecks({
    cdn: { enable: true, provider: "cdnjs" },
    respond: ({ method }) => method === "HEAD" ? { stall: "headers" } : undefined,
  });
  const done = checks.ready();
  while (checks.calls.length < 3) await new Promise(queueMicrotask);
  for (const expire of checks.timers.values()) expire();
  await done;
  assert.equal(checks.calls.length, 3);
  assert.ok(checks.calls.slice(1).every(({ req }) => req.destroyed));
  assert.equal(checks.logs.filter(([, text]) => text.includes("unknown (Request timed out)")).length, 2);
  assert.equal(checks.timers.size, 0);
});

test("custom CDN probes use exactly the URLs rendered by the helpers", async () => {
  const cdn = {
    enable: true,
    provider: "custom",
    custom_url: "http://assets.example/theme/:version/source/:path?download=1",
  };
  const checks = loadChecks({ cdn });
  await checks.ready();
  const helpers = new Map();
  vm.runInNewContext(fs.readFileSync(new URL("../scripts/helpers/theme-helpers.js", import.meta.url), "utf8"), {
    require: createRequire(new URL("../scripts/helpers/theme-helpers.js", import.meta.url)),
    URL,
    hexo: {
      extend: {
        helper: {
          register: (name, helper) => helpers.set(name, helper),
          get: () => () => { throw new Error("CDN rendering must not use local helpers"); },
        },
        filter: { register() {} },
      },
    },
  });
  const context = { theme: { cdn } };
  const script = helpers.get("renderJS").call(context, "main.js", { module: true, swupReload: true });
  const css = helpers.get("renderCSS").call(context, "css/build/theme.css");
  assert.equal(script, `<script type="module" src="http://assets.example/theme/${version}/source/js/build/main.js?download=1" data-swup-reload-script></script>`);
  assert.equal(css, `<link rel="stylesheet" href="http://assets.example/theme/${version}/source/css/build/theme.css?download=1">`);
  assert.deepEqual(checks.calls.slice(1).map(({ url }) => url), [
    script.match(/src="([^"]+)"/)[1],
    css.match(/href="([^"]+)"/)[1],
  ]);
});
