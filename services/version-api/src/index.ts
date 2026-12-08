import {
  buildVersionSnapshot,
  MAX_SNAPSHOT_AGE_MS,
  toLegacyVersionInfo,
  VERSION_SNAPSHOT_KEY,
} from "./version-tracker.ts";
import type { VersionSnapshot } from "./version-tracker.ts";

export interface Env {
  VERSION_SNAPSHOTS: KVNamespace;
}

function json(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const path = new URL(request.url).pathname;
    if (request.method !== "GET") {
      return new Response("Method Not Allowed", {
        status: 405,
        headers: { Allow: "GET" },
      });
    }
    if (path === "/") {
      return new Response(
        'This is hexo-theme-redefine version info api.\nhttps://github.com/EvanNotFound/hexo-theme-redefine\n',
        { headers: { "Content-Type": "text/plain; charset=utf-8" } },
      );
    }
    if (!["/api/info", "/api/v2/info", "/api/v3/info", "/api/health"].includes(path)) {
      return new Response("Not Found", { status: 404 });
    }

    const health = path === "/api/health";
    let snapshot: VersionSnapshot | null;
    try {
      snapshot = await env.VERSION_SNAPSHOTS.get<VersionSnapshot>(
        VERSION_SNAPSHOT_KEY,
        "json",
      );
    } catch (error) {
      console.error("Failed to read version snapshot", error);
      return json(
        health
          ? { ok: false, error: "Version snapshot is unavailable" }
          : { error: "Version snapshot is unavailable" },
        503,
      );
    }

    if (health) {
      const updatedAt = snapshot ? Date.parse(snapshot.updatedAt) : Number.NaN;
      if (!snapshot || !Number.isFinite(updatedAt)) {
        return json({ ok: false, error: "Version snapshot is not initialized" }, 503);
      }
      if (Date.now() - updatedAt > MAX_SNAPSHOT_AGE_MS) {
        return json(
          { ok: false, error: "Version snapshot is stale", updatedAt: snapshot.updatedAt },
          503,
        );
      }
      return json({ ok: true, updatedAt: snapshot.updatedAt });
    }

    if (!snapshot) {
      return json({ error: "Version snapshot is not initialized" }, 503);
    }
    if (path === "/api/v3/info") return json(snapshot);

    const legacy = toLegacyVersionInfo(snapshot);
    if (path === "/api/info") {
      return json({
        npmVersion: legacy.npmVersion,
        staticfileCDN: legacy.staticfileCDN,
        bootCDN: legacy.bootCDN,
      });
    }
    return json({
      status: "success",
      data: legacy,
      message: "Successfully fetched redefine version info.",
    });
  },

  async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
    const previous = await env.VERSION_SNAPSHOTS.get<VersionSnapshot>(
      VERSION_SNAPSHOT_KEY,
      "json",
    );
    const snapshot = await buildVersionSnapshot(previous);
    await env.VERSION_SNAPSHOTS.put(VERSION_SNAPSHOT_KEY, JSON.stringify(snapshot));
  },
};
