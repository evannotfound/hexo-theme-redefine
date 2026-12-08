import assert from "node:assert/strict";
import test from "node:test";
import worker from "./index.ts";
import type { Env } from "./index.ts";
import { CDN_IDS, VERSION_SNAPSHOT_KEY } from "./version-tracker.ts";
import type { VersionSnapshot } from "./version-tracker.ts";

const NOW = new Date("2026-12-08T12:00:00Z");

function snapshot(): VersionSnapshot {
  return {
    npm: { version: "2.9.0", checkedAt: NOW.toISOString() },
    cdns: Object.fromEntries(
      CDN_IDS.map((id) => [id, {
        version: id === "bootcdn" ? "2.8.5" : "2.9.0",
        state: "unknown",
        checkedAt: NOW.toISOString(),
        confirmedAt: NOW.toISOString(),
        source: id === "cdnjs" ? "cdnjs-api" : "asset-probe",
      }]),
    ) as VersionSnapshot["cdns"],
    updatedAt: NOW.toISOString(),
  };
}

function storage(value: VersionSnapshot | null) {
  const writes: string[] = [];
  const env = {
    VERSION_SNAPSHOTS: {
      async get(key: string, type: string) {
        assert.equal(key, VERSION_SNAPSHOT_KEY);
        assert.equal(type, "json");
        return value;
      },
      async put(key: string, json: string) {
        assert.equal(key, VERSION_SNAPSHOT_KEY);
        writes.push(json);
      },
    },
  } as unknown as Env;
  return { env, writes };
}

const read = (path: string, env: Env) =>
  worker.fetch(new Request(`https://redefine-version.ohevan.com${path}`), env);

test("public reads preserve v1, v2 and raw v3 payloads", async () => {
  const current = snapshot();
  const { env } = storage(current);
  const v1 = await read("/api/info", env);
  assert.equal(v1.status, 200);
  assert.deepEqual(await v1.json(), {
    npmVersion: "2.9.0", staticfileCDN: true, bootCDN: false,
  });
  const v2 = await read("/api/v2/info", env);
  assert.equal(v2.status, 200);
  assert.deepEqual(await v2.json(), {
    status: "success",
    data: {
      npmVersion: "2.9.0",
      staticfileCDN: true,
      bootCDN: false,
      zstaticCDN: true,
      cdnjsCDN: true,
      npmMirrorCDN: true,
    },
    message: "Successfully fetched redefine version info.",
  });
  assert.equal(v2.headers.get("cache-control"), "no-store");
  assert.deepEqual(await (await read("/api/v3/info", env)).json(), current);
});

test("missing snapshots return 503 for every version read", async () => {
  const { env } = storage(null);
  for (const path of ["/api/info", "/api/v2/info", "/api/v3/info"]) {
    const response = await read(path, env);
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), {
      error: "Version snapshot is not initialized",
    });
  }
});

test("health preserves freshness boundary and failure responses", async (t) => {
  t.mock.method(Date, "now", () => NOW.getTime());
  const current = snapshot();
  current.updatedAt = new Date(NOW.getTime() - 20 * 60_000).toISOString();
  const fresh = await read("/api/health", storage(current).env);
  assert.equal(fresh.status, 200);
  assert.deepEqual(await fresh.json(), { ok: true, updatedAt: current.updatedAt });
  current.updatedAt = new Date(NOW.getTime() - 20 * 60_000 - 1).toISOString();
  const stale = await read("/api/health", storage(current).env);
  assert.equal(stale.status, 503);
  assert.deepEqual(await stale.json(), {
    ok: false, error: "Version snapshot is stale", updatedAt: current.updatedAt,
  });
  for (const value of [null, { ...current, updatedAt: "invalid" }]) {
    const response = await read("/api/health", storage(value).env);
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), {
      ok: false, error: "Version snapshot is not initialized",
    });
  }
  const { env } = storage(null);
  t.mock.method(env.VERSION_SNAPSHOTS, "get", async () => { throw new Error("offline"); });
  t.mock.method(console, "error", () => {});
  const unavailable = await read("/api/health", env);
  assert.equal(unavailable.status, 503);
  assert.deepEqual(await unavailable.json(), {
    ok: false, error: "Version snapshot is unavailable",
  });
});

test("scheduled refresh persists a completed snapshot and retains confirmed state", async (t) => {
  const previous = snapshot();
  const { env, writes } = storage(previous);
  t.mock.method(globalThis, "fetch", async (url: string) => {
    if (url.startsWith("https://registry.npmjs.org/")) {
      return Response.json({
        "dist-tags": { latest: "2.9.0" },
        versions: { "2.8.5": {}, "2.9.0": {} },
      });
    }
    return new Response(null, { status: 404 });
  });
  await worker.scheduled({} as ScheduledController, env);
  assert.equal(writes.length, 1);
  const saved = JSON.parse(writes[0]) as VersionSnapshot;
  assert.equal(saved.npm.version, "2.9.0");
  assert.equal(saved.cdns.bootcdn.version, "2.8.5");
  assert.equal(saved.cdns.bootcdn.confirmedAt, previous.cdns.bootcdn.confirmedAt);
});

test("failed refresh never publishes a replacement", async (t) => {
  const { env, writes } = storage(snapshot());
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 404 }));
  await assert.rejects(
    worker.scheduled({} as ScheduledController, env),
    /Failed to fetch npm package metadata/,
  );
  assert.equal(writes.length, 0);
});

test("HTTP refresh is not a mutation endpoint", async () => {
  const { env, writes } = storage(snapshot());
  assert.equal((await read("/api/refresh", env)).status, 404);
  const response = await worker.fetch(new Request("https://example.com/api/refresh", {
    method: "POST",
  }), env);
  assert.equal(response.status, 405);
  assert.equal(writes.length, 0);
});
