const PACKAGE_NAME = "hexo-theme-redefine";
const MAIN_FILE = "js/main.js";
const FETCH_TIMEOUT_MS = 5_000;
const MAX_CANDIDATES = 10;
const RETRY_DELAY_MS = 200;

export const VERSION_SNAPSHOT_KEY = "versionSnapshot:v3";
export const MAX_SNAPSHOT_AGE_MS = 20 * 60 * 1_000;

export const CDN_IDS = [
  "staticfile",
  "bootcdn",
  "zstatic",
  "cdnjs",
  "npmMirror",
] as const;

export type CdnId = (typeof CDN_IDS)[number];
export type CdnState = "current" | "behind" | "unknown";

export interface CdnVersionInfo {
  version: string | null;
  state: CdnState;
  checkedAt: string;
  confirmedAt: string | null;
  source: "asset-probe" | "cdnjs-api";
}

export interface VersionSnapshot {
  npm: {
    version: string;
    checkedAt: string;
  };
  cdns: Record<CdnId, CdnVersionInfo>;
  updatedAt: string;
}

export interface LegacyVersionInfo {
  npmVersion: string;
  staticfileCDN: boolean;
  bootCDN: boolean;
  zstaticCDN: boolean;
  cdnjsCDN: boolean;
  npmMirrorCDN: boolean;
}

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;
type ProbeResult = "available" | "missing" | "unknown";

interface TrackerOptions {
  fetcher?: Fetcher;
  now?: Date;
}

interface NpmMetadata {
  "dist-tags"?: {
    latest?: unknown;
  };
  versions?: Record<string, unknown>;
}

interface Provider {
  id: Exclude<CdnId, "cdnjs">;
  url: string;
}

const providers: Provider[] = [
  {
    id: "staticfile",
    url: "https://cdn.staticfile.org/hexo-theme-redefine/{version}/js/main.js",
  },
  {
    id: "bootcdn",
    url: "https://cdn.bootcdn.net/ajax/libs/hexo-theme-redefine/{version}/js/main.js",
  },
  {
    id: "zstatic",
    url: "https://s4.zstatic.net/ajax/libs/hexo-theme-redefine/{version}/js/main.js",
  },
  {
    id: "npmMirror",
    url: "https://registry.npmmirror.com/hexo-theme-redefine/{version}/files/source/js/main.js",
  },
];

const sleep = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

async function request(
  fetcher: Fetcher,
  url: string,
  init?: RequestInit,
): Promise<Response | null> {
  let lastResponse: Response | null = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const response = await fetcher(url, {
        ...init,
        cache: "no-store",
        signal: controller.signal,
      });
      lastResponse = response;

      if (response.status !== 429 && response.status < 500) {
        return response;
      }
    } catch {
      lastResponse = null;
    } finally {
      clearTimeout(timeout);
    }

    if (attempt === 0) {
      await sleep(RETRY_DELAY_MS);
    }
  }

  return lastResponse;
}

async function fetchNpmVersions(fetcher: Fetcher) {
  const response = await request(
    fetcher,
    `https://registry.npmjs.org/${PACKAGE_NAME}`,
  );

  if (!response?.ok) {
    throw new Error("Failed to fetch npm package metadata");
  }

  const metadata = (await response.json()) as NpmMetadata;
  const latest = metadata["dist-tags"]?.latest;

  if (typeof latest !== "string") {
    throw new Error("npm package metadata does not contain a latest version");
  }

  const published = Object.keys(metadata.versions ?? {}).reverse();
  return {
    latest,
    versions: [latest, ...published.filter((version) => version !== latest)],
  };
}

function versionsToCheck(versions: string[], previousVersion: string | null) {
  if (!previousVersion) {
    return versions.slice(0, MAX_CANDIDATES);
  }

  const previousIndex = versions.indexOf(previousVersion);
  if (previousIndex === -1) {
    return versions.slice(0, MAX_CANDIDATES);
  }

  return versions.slice(0, previousIndex).slice(0, MAX_CANDIDATES);
}

async function probeAsset(
  fetcher: Fetcher,
  urlTemplate: string,
  version: string,
): Promise<ProbeResult> {
  const response = await request(
    fetcher,
    urlTemplate.replace("{version}", version),
    { method: "HEAD" },
  );

  if (response?.ok) {
    return "available";
  }

  if (response?.status === 404 || response?.status === 410) {
    return "missing";
  }

  return "unknown";
}

async function probeCdnjsVersion(
  fetcher: Fetcher,
  version: string,
): Promise<ProbeResult> {
  const response = await request(
    fetcher,
    `https://api.cdnjs.com/libraries/${PACKAGE_NAME}/${version}?fields=version,files`,
  );

  if (response?.status === 404) {
    return "missing";
  }

  if (!response?.ok) {
    return "unknown";
  }

  const data = (await response.json()) as {
    version?: unknown;
    files?: unknown;
  };

  if (data.version !== version || !Array.isArray(data.files)) {
    return "unknown";
  }

  return data.files.includes(MAIN_FILE) ? "available" : "missing";
}

async function discoverCdnjsVersion(
  fetcher: Fetcher,
  npmVersion: string,
  checkedAt: string,
): Promise<CdnVersionInfo> {
  const response = await request(
    fetcher,
    `https://api.cdnjs.com/libraries/${PACKAGE_NAME}?fields=version,assets`,
  );

  if (!response?.ok) {
    return {
      version: null,
      state: "unknown",
      checkedAt,
      confirmedAt: null,
      source: "cdnjs-api",
    };
  }

  const data = (await response.json()) as {
    version?: unknown;
    assets?: Array<{ version?: unknown; files?: unknown }>;
  };
  const asset = data.assets?.find((item) => item.version === data.version);

  if (
    typeof data.version !== "string" ||
    !Array.isArray(asset?.files) ||
    !asset.files.includes(MAIN_FILE)
  ) {
    return {
      version: null,
      state: "unknown",
      checkedAt,
      confirmedAt: null,
      source: "cdnjs-api",
    };
  }

  return {
    version: data.version,
    state: data.version === npmVersion ? "current" : "behind",
    checkedAt,
    confirmedAt: checkedAt,
    source: "cdnjs-api",
  };
}

async function trackProvider(
  versions: string[],
  previous: CdnVersionInfo | undefined,
  checkedAt: string,
  source: CdnVersionInfo["source"],
  probe: (version: string) => Promise<ProbeResult>,
): Promise<CdnVersionInfo> {
  const npmVersion = versions[0];
  const candidates = versionsToCheck(versions, previous?.version ?? null);
  let uncertain = false;

  for (const version of candidates) {
    const result = await probe(version);

    if (result === "available") {
      return {
        version,
        state:
          version === npmVersion ? "current" : uncertain ? "unknown" : "behind",
        checkedAt,
        confirmedAt: checkedAt,
        source,
      };
    }

    if (result === "unknown") {
      uncertain = true;
    }
  }

  if (!previous?.version) {
    return {
      version: null,
      state: "unknown",
      checkedAt,
      confirmedAt: null,
      source,
    };
  }

  return {
    ...previous,
    state:
      previous.version === npmVersion
        ? "current"
        : uncertain
          ? "unknown"
          : "behind",
    checkedAt,
    source,
  };
}

export async function buildVersionSnapshot(
  previous: VersionSnapshot | null,
  options: TrackerOptions = {},
): Promise<VersionSnapshot> {
  const fetcher = options.fetcher ?? ((url, init) => fetch(url, init));
  const checkedAt = (options.now ?? new Date()).toISOString();
  const npm = await fetchNpmVersions(fetcher);

  const providerEntries = await Promise.all(
    providers.map(async (provider) => {
      const info = await trackProvider(
        npm.versions,
        previous?.cdns[provider.id],
        checkedAt,
        "asset-probe",
        (version) => probeAsset(fetcher, provider.url, version),
      );
      return [provider.id, info] as const;
    }),
  );

  const cdnjs = previous?.cdns.cdnjs?.version
    ? await trackProvider(
        npm.versions,
        previous.cdns.cdnjs,
        checkedAt,
        "cdnjs-api",
        (version) => probeCdnjsVersion(fetcher, version),
      )
    : await discoverCdnjsVersion(fetcher, npm.latest, checkedAt);

  return {
    npm: {
      version: npm.latest,
      checkedAt,
    },
    cdns: {
      ...(Object.fromEntries(providerEntries) as Record<
        Exclude<CdnId, "cdnjs">,
        CdnVersionInfo
      >),
      cdnjs,
    },
    updatedAt: checkedAt,
  };
}

export function toLegacyVersionInfo(
  snapshot: VersionSnapshot,
): LegacyVersionInfo {
  const isCurrent = (cdn: CdnId) =>
    snapshot.cdns[cdn].version === snapshot.npm.version;

  return {
    npmVersion: snapshot.npm.version,
    staticfileCDN: isCurrent("staticfile"),
    bootCDN: isCurrent("bootcdn"),
    zstaticCDN: isCurrent("zstatic"),
    cdnjsCDN: isCurrent("cdnjs"),
    npmMirrorCDN: isCurrent("npmMirror"),
  };
}
