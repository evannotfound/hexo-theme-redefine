import assert from "node:assert/strict";
import test from "node:test";
import {
  buildVersionSnapshot,
  CDN_IDS,
  toLegacyVersionInfo,
} from "./version-tracker.ts";
import type { CdnVersionInfo, VersionSnapshot } from "./version-tracker.ts";

const NOW = new Date("2026-08-29T16:00:00.000Z");

const jsonResponse = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });

function previousSnapshot(cdnjsVersion = "2.8.5"): VersionSnapshot {
  const cdns = Object.fromEntries(
    CDN_IDS.map((id) => {
      const info: CdnVersionInfo = {
        version: id === "cdnjs" ? cdnjsVersion : "2.9.0",
        state: id === "cdnjs" ? "behind" : "current",
        checkedAt: "2026-08-29T15:55:00.000Z",
        confirmedAt: "2026-08-29T15:55:00.000Z",
        source: id === "cdnjs" ? "cdnjs-api" : "asset-probe",
      };
      return [id, info];
    }),
  ) as VersionSnapshot["cdns"];

  return {
    npm: {
      version: "2.9.0",
      checkedAt: "2026-08-29T15:55:00.000Z",
    },
    cdns,
    updatedAt: "2026-08-29T15:55:00.000Z",
  };
}

const npmMetadata = () =>
  jsonResponse({
    "dist-tags": { latest: "2.9.0" },
    versions: { "2.8.5": {}, "2.9.0": {} },
  });

test("discovers the latest published version for every CDN", async () => {
  const snapshot = await buildVersionSnapshot(null, {
    now: NOW,
    fetcher: async (url) => {
      if (url.startsWith("https://registry.npmjs.org/")) {
        return npmMetadata();
      }

      if (url.includes("api.cdnjs.com/libraries/hexo-theme-redefine?")) {
        return jsonResponse({
          version: "2.9.0",
          assets: [{ version: "2.9.0", files: ["js/main.js"] }],
        });
      }

      return new Response(null, { status: 200 });
    },
  });

  assert.equal(snapshot.npm.version, "2.9.0");
  for (const cdn of CDN_IDS) {
    assert.equal(snapshot.cdns[cdn].version, "2.9.0");
    assert.equal(snapshot.cdns[cdn].state, "current");
  }
});

test("advances cdnjs after its metadata confirms the new version", async () => {
  const snapshot = await buildVersionSnapshot(previousSnapshot(), {
    now: NOW,
    fetcher: async (url) => {
      if (url.startsWith("https://registry.npmjs.org/")) {
        return npmMetadata();
      }

      return jsonResponse({ version: "2.9.0", files: ["js/main.js"] });
    },
  });

  assert.equal(snapshot.cdns.cdnjs.version, "2.9.0");
  assert.equal(snapshot.cdns.cdnjs.state, "current");
  assert.equal(snapshot.cdns.cdnjs.confirmedAt, NOW.toISOString());
});

test("retains the last cdnjs version when the new version is missing", async () => {
  const snapshot = await buildVersionSnapshot(previousSnapshot(), {
    now: NOW,
    fetcher: async (url) => {
      if (url.startsWith("https://registry.npmjs.org/")) {
        return npmMetadata();
      }

      return jsonResponse({ error: true }, 404);
    },
  });

  assert.equal(snapshot.cdns.cdnjs.version, "2.8.5");
  assert.equal(snapshot.cdns.cdnjs.state, "behind");
});

test("marks a failed check unknown without regressing the confirmed version", async () => {
  const snapshot = await buildVersionSnapshot(previousSnapshot(), {
    now: NOW,
    fetcher: async (url) => {
      if (url.startsWith("https://registry.npmjs.org/")) {
        return npmMetadata();
      }

      return jsonResponse({ error: true }, 503);
    },
  });

  assert.equal(snapshot.cdns.cdnjs.version, "2.8.5");
  assert.equal(snapshot.cdns.cdnjs.state, "unknown");
  assert.equal(
    snapshot.cdns.cdnjs.confirmedAt,
    "2026-08-29T15:55:00.000Z",
  );
});

test("legacy booleans depend on confirmed versions, not check state", () => {
  const snapshot = previousSnapshot("2.9.0");
  snapshot.cdns.cdnjs.state = "unknown";

  assert.equal(toLegacyVersionInfo(snapshot).cdnjsCDN, true);
});
