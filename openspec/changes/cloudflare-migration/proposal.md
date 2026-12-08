## Why

The demo, documentation, and version API currently depend on Vercel deployment infrastructure, while the API lives outside the pnpm monorepo. Move them to Cloudflare Workers without changing the theme's published clients, documentation experience, or existing custom domains.

## What Changes

- Serve the canonical Hexo demo from Workers Static Assets, not Pages. Keep production and preview build modes and GitHub Actions' unprivileged-build/privileged-deploy separation.
- Keep Next.js and Fumadocs for documentation, upgrade to compatible patched Next.js 16.4.x and matching `eslint-config-next`, and package the runtime with OpenNext for Workers. The user approved 16.4.x because adapters supporting the existing locale proxy no longer accept 16.2.x.
- Import the sibling version tracker and its tests into `services/version-api` as a native TypeScript Worker, with Workers KV holding the existing v3 snapshot. Preserve public v1/v2/v3 reads, health semantics, and confirmed CDN state.
- **BREAKING**: remove the API's authenticated HTTP refresh route and `CRON_SECRET` in the target service. Cloudflare scheduled events every five minutes replace the VPS HTTP cron.
- Replace Vercel deployment credentials, prebuilt format, and `vercel.app` aliases with Workers deployments and supported Cloudflare previews. Keep `redefine.ohevan.com`, `redefine-preview.ohevan.com`, `redefine-docs.ohevan.com`, and `redefine-version.ohevan.com`.
- Resolve the demo fixture's Vercel Blob asset after verifying an equivalent replacement or obtaining approval to remove it; retain unrelated external Vercel links.
- Ship implementation in reviewable commits with aligned English/Chinese contributor guidance; provide approval-gated cutover instructions directly in conversation, not as a dedicated published guide.

## Capabilities

### New Capabilities

- `cloudflare-deployment`: independent demo/docs/API Workers, documentation parity, preview trust boundaries, and explicit cutover prerequisites.
- `version-api`: compatible read contracts, snapshot persistence, and scheduled-only refresh.

### Modified Capabilities

- `demo-deployment-mode`: replace the Vercel-specific deployment contract while preserving canonical generation and target-specific asset behavior.
- `artifact-publication`: use trusted deployment tooling for prebuilt PR artifacts rather than requiring a privileged checkout of the PR head.

## Impact

- Future code changes affect `docs/`, `dev/`, `.github/workflows/`, workspace metadata/lockfile, and the new `services/version-api/`; root theme publication to npm and Aliyun remains unchanged.
- Future dependencies include compatible OpenNext/Wrangler versions and Worker types; no new API framework or SQL database is required.
- Account/zone identifiers, permissions, resource bindings, plan capacity, current dashboard branch connections, snapshot transfer, and domain routing remain explicit operational prerequisites.
- The user authorized a separate proposal commit followed by implementation in coherent commits. Live resource creation, deployment, DNS/secret changes, sibling-repository modification, and old-infrastructure teardown remain outside this authorization.
