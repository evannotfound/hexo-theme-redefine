# Version API

Private native TypeScript Worker; the tracker is imported from
`redefine-version-api` without changing its discovery algorithm.

From the repository root, with Node.js 24 and pnpm 11.20.0:

```sh
pnpm --dir services/version-api check
pnpm --dir services/version-api build
```

`check` runs the existing tracker tests, Worker handler tests and TypeScript.
For one test file: `pnpm --dir services/version-api exec node --test src/index.test.ts`.
`build` bundles with Wrangler's deployment dry-run; it neither deploys nor
establishes live acceptance. No server is required for these checks.

## Public contracts

- `GET /api/info`: legacy npm/staticfile/bootcdn fields.
- `GET /api/v2/info`: unchanged success envelope for published theme clients.
- `GET /api/v3/info`: raw snapshot.
- All three reads return 503 if the snapshot has not been initialized.
- `GET /api/health`: 200 for a valid snapshot at most 20 minutes old; 503 for
  missing/invalid/stale state or unavailable storage.
- `/` identifies the API and links to the theme repository.

Cloudflare invokes `scheduled()` every five minutes (UTC). There is no HTTP
refresh endpoint or `CRON_SECRET`. Reads do not trigger polling. A failed refresh
does not overwrite the previous snapshot or its timestamp. Individual provider
uncertainty retains the tracker's previous confirmed version.

## Operator prerequisites

Live deployment is a separate approved operation. Confirm the Worker name,
Cloudflare account, token permissions and the `redefine-version.ohevan.com`
custom domain. The checked-in KV ID is an explicit placeholder, not a resource.
Prepare ignored `wrangler.deploy.json` from `wrangler.jsonc`, replacing
`REPLACE_WITH_VERSION_KV_NAMESPACE_ID` with an existing namespace ID. Do not
omit the ID: automatic provisioning could create an empty namespace.
Provide `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` to deployment tooling.

Before domain cutover, export and seed the existing JSON snapshot at
`versionSnapshot:v3`, preserving confirmed versions and timestamps. Old
per-field Redis keys and Vercel KV credentials are not used. KV reads are
eventually consistent: changes and previously missing keys can take 60 seconds
or more to propagate. Allow propagation and successful scheduled updates before
cutover; keep old infrastructure recoverable until retirement is approved.

The unchanged tracker can make 102 logical fetch attempts (excluding redirects
and KV operations), above the free-plan 50-subrequest limit. An appropriate paid
plan is required. Its nominal sequential timeout/retry envelope is 214.2 seconds,
but JSON body reads and storage are not bounded by that calculation. Cron does
not promise mutual exclusion; no distributed lock is introduced. Assess runtime
margin before cutover rather than silently reducing candidates or retries.

Cron changes can take up to 15 minutes to propagate. Coordinate replacing the
VPS scheduler with Cloudflare scheduling during cutover. No preview refresh HTTP
route is provided and no automatic public fork deployment is supported.
