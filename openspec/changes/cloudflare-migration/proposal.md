## Why

Move the demo and documentation from Vercel to Cloudflare Workers while preserving their experience and custom domains. The theme does not need a custom version service: npm identifies installable updates, and the theme can check its configured CDN directly. This approved scope replaces the earlier API migration plan.

## What Changes

- Serve the canonical Hexo demo from Workers Static Assets, not Pages. Keep production and preview build modes and GitHub Actions' unprivileged-build/privileged-deploy separation.
- Keep Next.js and Fumadocs for documentation, upgrade to compatible patched Next.js 16.4.x and matching `eslint-config-next`, and package the runtime with OpenNext for Workers. The user approved 16.4.x because adapters supporting the existing locale proxy no longer accept 16.2.x.
- Replace the theme's API call with one bounded npm `latest` request and semantic-version comparison. When CDN is enabled, probe only configured-provider production JS/CSS entries for the installed theme version, with available/missing/unknown informational results and no retries or provider switching.
- Remove the newly added `services/version-api` Worker, KV/Cron configuration, deployment workflow, workspace entry, and API-only dependencies. Do not deploy a replacement API.
- Replace demo/docs Vercel deployment credentials, prebuilt format, and `vercel.app` aliases with Workers deployments and supported Cloudflare previews. Keep production domains `redefine.ohevan.com` and `redefine-docs.ohevan.com`; enable native custom Preview URLs under those domains after attachment, retaining `workers.dev` URLs for named staging and PR Previews under the same two Workers.
- Publish a short bilingual deprecation notice in the existing migration guide. Leave the live API, VPS scheduler, and sibling repository unchanged until a replacement release and separately chosen retirement date.
- Resolve the demo fixture's Vercel Blob asset after verifying an equivalent replacement or obtaining approval to remove it; retain unrelated external Vercel links.
- Ship implementation in reviewable commits with aligned English/Chinese contributor guidance; provide approval-gated cutover instructions directly in conversation, not as a dedicated published guide.

## Capabilities

### New Capabilities

- `cloudflare-deployment`: independent demo/docs Workers, documentation parity, preview trust boundaries, and explicit cutover prerequisites.
- `theme-update-checks`: direct npm updates and configured-CDN installed-version entry probes without a custom API.

### Modified Capabilities

- `demo-deployment-mode`: replace the Vercel-specific deployment contract while preserving canonical generation and target-specific asset behavior.
- `artifact-publication`: use trusted deployment tooling for prebuilt PR artifacts rather than requiring a privileged checkout of the PR head.

## Impact

- Code changes affect `docs/`, `dev/`, `.github/workflows/`, workspace metadata/lockfile, and theme generation scripts. The approved single-main follow-up makes `release.yml` explicitly orchestrate npm/Aliyun publication, GitHub Release creation, then stable demo and production docs deployment from version tags, while relevant `main` pushes update named `Staging` Previews under `redefine-demo` and `redefine-docs`. Each service shares one Worker-scoped repository token across production and Previews. Both packages pin Wrangler `4.170.0`; docs retain Next.js `16.4.6` and OpenNext `1.20.20`.
- Dependencies include compatible OpenNext/Wrangler versions and runtime semver; no API Worker, KV, Cron, API framework, or database is needed.
- Demo/docs account/zone identifiers, permissions, resource bindings, plan capacity, current dashboard branch connections, and domain routing remain explicit operational prerequisites. No paid-plan requirement exists solely for API polling.
- The user authorized a separate proposal commit followed by implementation in coherent commits. Live resource creation, deployment, DNS/secret changes, sibling-repository modification, and old-infrastructure teardown remain outside this authorization.
