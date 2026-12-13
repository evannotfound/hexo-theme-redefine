## Context

The root is the published Hexo theme; `dev/site/` is its canonical demo and `docs/` is a private Next.js/Fumadocs workspace. The standalone version API is deprecated, not a migration target. Its live service, VPS scheduler, and sibling `../redefine-version-api` repository remain unchanged pending a replacement release and separately chosen retirement date.

`main` is the sole long-lived branch. Relevant pushes deploy persistent demo and docs staging. `release.yml` validates stable version tags, publishes npm and Aliyun, creates the GitHub Release, then enables stable demo and production docs deployment and issue closure. PR previews target `main`; demo previews split unprivileged generation from privileged `workflow_run` artifact deployment and commenting, while docs runtime previews accept same-repository PRs only.

The user authorized proposal and implementation commits and subsequently replaced the API migration with direct theme checks. Make forward commits, not a migration revert. This authorization does not include live rollout or API retirement.

## Goals / Non-Goals

**Goals:**

- Independently deploy demo and docs to Workers from the existing pnpm monorepo and GitHub Actions.
- Retain both production custom domains, docs behavior, and canonical demo modes; use generated URLs for Previews.
- Replace the theme API dependency with direct npm latest comparison and configured-CDN installed-version entry checks.
- Make preview security, offline checks, operational prerequisites, cutover, and rollback explicit.

**Non-Goals:**

- Cloudflare Pages, Astro, vinext, static-export rewrites, docs UI redesign, or changing the default docs locale.
- A generic deployment framework, API framework, SQL store, distributed locking system, or speculative cache queues/Durable Objects.
- Fixing unrelated locale/route issues, scanning CDN candidates/providers, or removing third-party Vercel links.
- Live deployments, resource provisioning, DNS/secrets/dashboard edits, sibling-repository edits, or automatic teardown.

## Decisions

### 1. Keep service ownership and independent deployment

| Service | Owned source | Workers payload | Retained host |
| --- | --- | --- | --- |
| Production demo | root theme + `dev/site/` | generated Hexo static assets | `redefine.ohevan.com` |
| Demo staging | root theme + `dev/site/` on `main` | named `Staging` Preview under `redefine-demo` | `staging.redefine.ohevan.com` after domain attachment; `workers.dev` remains available |
| Production documentation | `docs/` at the release tag | OpenNext Worker + static assets | `redefine-docs.ohevan.com` |
| Documentation staging | `docs/` on `main` | named `Staging` Preview under `redefine-docs` | `staging.redefine-docs.ohevan.com` after domain attachment; `workers.dev` remains available |

Use repository-managed configuration and package scripts, not a combined Next.js application or dashboard-only build definition. Both demo and docs pin Wrangler `4.170.0`, with `dev/site/wrangler.jsonc` and `docs/wrangler.jsonc`. Keep Next.js and eslint-config-next `16.4.6` and OpenNext `1.20.20`; no framework replacement is part of this migration. The repository baseline is Node.js 24.x and pnpm `11.20.0`.

The demo continues root install/build/link/generate with developer mode and CDN disabled through theme defaults and minimal demo overrides. Local `pnpm dev` applies `_config.dev.yml`; deployment never rewrites tracked configuration. Both demos serve templates and assets from the same checkout. Serve generated multipage HTML, directory indexes, assets, and custom 404 through Workers Static Assets, without an SPA fallback or unnecessary application Worker. Demo `deploy` targets production; `deploy:check` checks packaging without uploading. Main and PR jobs use named Previews.

Stable releases require an exact `vX.Y.Z` tag matching `package.json`. Explicit npm and Aliyun jobs must succeed before GitHub Release creation. That completed release enables stable demo and production docs deployment from the same tag, plus ready-for-release issue closure. Release runs are serialized. Refuse npm publication below npm latest. Immediately before either production deployment, require the candidate's completed stable GitHub Release to exist and no newer completed stable release. GitHub Release creation proves both publishers succeeded; a newer npm-only publication does not block retrying the latest completed release's deployment. Rerun failed jobs to retry deployment without repeating successful publishing jobs. Manual version bumps/tags remain; merging to `main` never publishes npm or updates production.

Use only Workers `redefine-demo` and `redefine-docs`, retaining production domains `redefine.ohevan.com` and `redefine-docs.ohevan.com`. Main updates the named `Staging` Preview under each Worker; PRs use `pr-N`. Both run `wrangler preview --ignore-base-config` against the top-level Worker without a Wrangler environment. Capture native Preview URLs for GitHub deployment environments and summaries from `.preview_urls[0]` in the `type: "preview"` NDJSON record written to `WRANGLER_OUTPUT_FILE_PATH`, keeping console asset progress logs out of parsing. Existing top-level production custom-domain routes set `previews_enabled: true` and retain the default `enabled: true`; domains/routes stay outside `previews`. Once attached, these provide the custom staging hosts above and `pr-N` under each same base domain. Attachment requires an initial Worker deployment. Migration bootstrap and domain setup need explicit authorization; bootstrap uses the approved released version, and subsequent production updates follow stable release tags. Existing `workers.dev` Preview URLs remain usable. Existing standalone staging Workers remain untouched until replacement Previews pass live acceptance.

| GitHub environment | Rule type | Allowed ref |
| --- | --- | --- |
| `demo-production` | Tag | `v*` |
| `docs-production` | Tag | `v*` |
| `demo-staging` | Branch | `main` |
| `docs-staging` | Branch | `main` |
| `demo-pr-preview` | Branch | `main` |
| `docs-pr-preview` | Branch | `refs/pull/*/merge` |

Credentials remain once in repository Actions secrets. Keep the shared `CLOUDFLARE_ACCOUNT_ID`. All demo jobs export `CF_DEMO_TOKEN` and all docs jobs export `CF_DOCS_TOKEN` as `CLOUDFLARE_API_TOKEN`, with no broad-token fallback. Token names are `github-redefine-demo` and `github-redefine-docs`, each with Workers Editor scoped to its one existing Worker. Production and Previews share the service's token. Worker creation and production domain setup are separate operator tasks with appropriate privileges. Environments control branch/tag rules and approvals, without duplicate secrets.

### 2. Keep the docs runtime and use the smallest supported OpenNext setup

Upgrade `next` and `eslint-config-next` together from 16.1.1 to compatible patched 16.4.x. The user approved this adjustment after published npm metadata showed that OpenNext's proxy-supporting releases no longer accept 16.2.x; current OpenNext 1.20.20 requires Next >=16.4.5 and Wrangler ^4.148.0. Resolve and pin compatible versions against the actual peer range and shared lockfile, using sufficiently aged dependencies rather than expanding release-age bypasses. Retain Fumadocs core/UI 16.4.7 and MDX 14.2.5 unless the selected supported combination requires a coordinated change.

Preserve filesystem bilingual MDX, MDX configuration, the legacy redirect helper, Markdown rewrites/routes, `images.unoptimized`, Mandarin search behavior, and `next/og` social images. Preserve the Fumadocs locale behavior in `docs/src/proxy.ts` and the current default `en`; a fixed English redirect is not an equivalent replacement.

Follow OpenNext's Node-compatible Worker entry/assets setup. Its current support matrix marks Next.js Node middleware/proxy experimental since adapter 1.20.3: treat locale routing as an acceptance gate, not as a proven compatibility result. If the supported combination cannot preserve it, stop for a decision rather than changing user-visible routing.

For current build-time SSG without revalidation, prefer OpenNext's read-only Workers Static Assets incremental cache. This retains runtime route handlers; it is not `output: export`. Confirm the actual build's cache needs. Use a minimal R2 incremental cache only if those needs require a writable store; do not add queue/tag-cache/DO infrastructure without an existing revalidation requirement. Preserve immutable Next asset headers. Do not copy unused image bindings when image optimization remains disabled.

### 3. Use current Workers Previews, not aliased production versions

Use Workers **Previews** for PRs through the pinned Wrangler tooling in both packages. Capture returned URLs for comments rather than synthesizing `workers.dev` names. Do not retain `vercel.app` aliases or use version aliases as branch isolation: Version URLs run against the uploaded version's production resources.

Use named staging and PR Previews for both services, with native generated Preview URLs. No Pages project is introduced. Pin the supported CLI and verify static-only artifact packaging in offline checks. Keep assets and compatibility settings at the top level and production routes outside `previews`.

Previews are not a blanket sandbox for secrets: any storage needs explicit separate resources and service bindings target deployed Workers. Docs runtime previews are limited to same-repository PRs with no production runtime secrets or data bindings. Build all docs modes against top-level `redefine-docs`. Its read-only static cache uses the top-level `ASSETS` binding and needs no self-reference service binding or revalidation queue; do not add a Preview service binding that calls deployed production.

### 4. Preserve the GitHub Actions trust boundary

Continue unprivileged PR builds with no Cloudflare credentials. A privileged deployment checks the originating workflow/repository, successful run, PR identity and head SHA, and artifact provenance; it uses trusted base-branch deployment configuration and pinned tooling. The SHA identifies the artifact, not executable code to check out in a credentialed job.

For fork demo previews the only PR-controlled input to the deploy job is generated static content. Do not execute its scripts, install its dependencies, load its deployment configuration, or honor executable hooks. Extract only the static artifact payload into the trusted deployment path. Platform control files must be governed by the trusted packaging policy, not allowed to supply arbitrary deployment settings.

Keep build and deploy jobs distinct for trusted runtime artifacts as well. Run metadata and artifact selection must prevent stale workflow results from replacing a newer PR preview. Comment the actual Cloudflare Preview/deployment URL. Use narrowly scoped Cloudflare credentials only at the deploy boundary; do not give forks production bindings. Runtime previews need a separate trust decision, even though static artifact upload is allowed.

### 5. Check installable updates and configured CDN entries in the theme

Use `https://registry.npmjs.org/hexo-theme-redefine/latest` once per ready event, validate its external version with runtime `semver`, and notify only when semantically newer than the trusted installed package version. npm latest identifies an installable release; GitHub remains the release-notes/project link, not a fallback version source.

When CDN is enabled, HEAD only `js/build/main.js` and `css/build/theme.css` at the installed version on the configured provider. Share the renderer's provider mapping, npmmirror default, and custom `:version`/`:path` substitution in one focused resolver without changing markup semantics. Probe production entries even if developer mode is enabled; do not scan other providers, candidate versions, or npm latest assets. Disabled CDN makes no CDN requests.

Keep Node's HTTP/HTTPS transport to avoid raising consumer runtime requirements; the root package declares no Node engine floor. Use a 3-second absolute deadline covering connection and npm body reads, destroy expired requests, and never retry, cache, or fall back. Support HTTP custom URLs just as rendering does. npm failure must not suppress CDN checks.

Report each probed entry as available from this build machine for 2xx, missing for 404/410, or unknown for timeout/network/other statuses, including redirects. Do not claim complete asset coverage or global reachability. All check failures are informational and do not fail generation or switch CDN configuration. Remove unused `cdnTestStatus_*` locals.

### 6. Remove unused API infrastructure without retiring the live service

Delete the newly added `services/version-api` package, Worker KV/Cron configuration, deployment workflow, workspace entry, and dependencies used only by it. Keep the CLI and types required by each owning package. No API Worker, snapshot transfer, polling, distributed locking, compatibility proxy, or API-specific paid-plan prerequisite remains.

Add an aligned notice to the existing Chinese/English migration guides: updated themes use npm directly and configured-CDN installed-version probes; older published themes still call the old endpoint and will not switch automatically. The live API and VPS remain unchanged until the replacement release and a separately announced retirement date. No date is currently decided. Do not redirect the old endpoint to an incompatible npm response or change the sibling repository.

### 7. Complete the Vercel exit without indiscriminate removal

Replace demo/docs Vercel-specific CLI/action usage, tar layout, credentials, aliases, and owned deployment configuration. Inventory docs dashboard Git connections and disable old automatic deployment only during an approved transition; repository files cannot prove their current settings.

The Vercel Blob URL at `dev/site/source/_posts/theme-demo-basic.md:93` is a demo fixture dependency, not verified owned infrastructure. Verify an equivalent replacement (the nearby `storage.ohevan.com` URL is only a candidate), or obtain approval to remove it, before declaring the exit complete. If neither is possible, retain the link and report the blocker. External examples, people's Vercel sites, and third-party documentation references are not migration targets.

Update contributor guidance in English and Chinese and applicable `AGENTS.md` files with ownership, commands, generated output, and preview restrictions. Provide operational prerequisites, cutover steps, and rollback instructions directly in conversation rather than publishing a dedicated bilingual cutover guide. Reuse the existing docs-guidance requirements rather than duplicating them as a new capability.

## Risks / Trade-offs

- [Experimental docs proxy support or unsupported bundle dependencies] → select supported patched versions, run docs checks/OpenNext build/dry-run, and gate rollout on explicitly approved routing acceptance; do not silently rewrite locale behavior.
- [OpenNext cache/Preview incompatibility] → keep the read-only SSG cache in each build's assets, omit unused self-reference bindings, and verify runtime behavior separately before cutover.
- [Untrusted preview code reaches credentials or production data] → static-data-only fork deploys, trusted tooling/config, provenance validation, and separately approved isolated runtime previews.
- [Direct checks are location-specific or inconclusive] → distinguish missing from unknown and describe only the two entry probes; do not switch providers or fail generation.
- [Old published clients still call the API] → ship the replacement and deprecation notice first; leave live resources untouched until separately approved retirement.
- [Premature removal makes rollback impossible] → leave old demo/docs resources recoverable until separately approved cutover/retirement.
- [Unknown account/dashboard/asset state] → list the missing facts as blockers, never fabricate IDs or claim an unverified replacement is equivalent.

## Migration Plan

### Reviewable code stages

1. Create the authorized standalone proposal commit.
2. Commit docs upgrade/OpenNext integration and its contributor guidance.
3. Commit demo static deployment packaging and safe PR/branch/production CI replacement.
4. Commit direct npm/CDN checks, shared URL resolution, runtime semver dependency, and controlled behavioral tests.
5. Commit removal of the newly added API infrastructure, revised artifacts, and bilingual deprecation notice. Retain docs deployment CI and contributor guidance. Provide demo/docs cutover instructions in conversation, without live actions or theme release publishing.

### Checks before any rollout

- Demo: run root `pnpm check`; verify both demos' built/local assets, and multipage/404 artifact packaging with Wrangler dry runs without live deployment.
- Docs: run `pnpm --dir docs check`, OpenNext production build, and deployment dry-run/bundle-size checks. These prove source/build compatibility, not live locale/search/image behavior.
- Theme checks: controlled request/timer tests for semantic comparison, independent npm failure, disabled CDN, selected provider/installed version paths, custom rendered URL parity, missing/unknown outcomes, and deadline cancellation without retries. Run theme build and generation checks without live CDN verification.
- CI: check workflow structure and exercise artifact/provenance packaging at the trust boundary; reject PR-supplied executable config and stale artifacts. Test stable tag/version and stale publication/deployment decisions with controlled metadata.
- Do not start servers or browsers by default. Only when explicitly approved, conduct targeted runtime route acceptance for locale redirects, representative English/Chinese docs, Mandarin search, Markdown endpoints, social images, and demo deep links/404s. Record runtime results separately from build/dry-run evidence.

### Separately approved operational cutover

After code review/checks and explicit operational approval: confirm demo/docs account/zone permissions, domains, plan and isolated resources; deploy named staging Previews; perform the approved runtime acceptance; then switch the two production demo/docs custom domains. Keep standalone staging Workers until replacement acceptance. GitHub deployment environments and required credentials are operator setup prerequisites. No API domain or scheduler cutover is part of this migration.

Keep previous demo/docs Vercel deployments recoverable during an agreed observation window. Rollback restores their prior domain routing/deployments. Disconnect their old Git integrations, revoke obsolete secrets, and retire their old resources only with further explicit approval after acceptance. The live API, VPS scheduler/storage, and sibling repository are untouched; their retirement date and later teardown require a separate decision after the replacement theme release.

## Open Questions

- Which Cloudflare account/zone, token scope, plan, and isolated preview resources are approved? Worker names are specified above; current docs packaging uses read-only static cache without R2.
- What docs Vercel dashboard branch/Git connections exist today, and when may they be disabled? What approval/environment gates should activate the replacement workflows?
- Can the selected OpenNext/Wrangler combination serve this docs app's proxy, social images, tokenizer, and preview self-reference without behavior changes? Exact dependency pins are resolved during implementation.
- What approved asset replaces the Blob URL, or may that example be removed?
- Who will approve demo/docs runtime acceptance, domain cutover, observation window, rollback, and eventual retirement?
- After the replacement theme release, what API retirement date and notice window will be announced? No live retirement is authorized here.

## References

Official documentation consulted on 2026-12-08; implementation must recheck version-sensitive details:

- [OpenNext support matrix](https://opennext.js.org/cloudflare), [setup](https://opennext.js.org/cloudflare/get-started), and [caching](https://opennext.js.org/cloudflare/caching).
- [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/).
- [Workers Previews](https://developers.cloudflare.com/workers/previews/), [workflow comparison](https://developers.cloudflare.com/workers/previews/compare-workflows/), and [resource isolation/limitations](https://developers.cloudflare.com/workers/previews/resources/).
- [Version URLs](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/) (the former `/workers/configuration/previews/` URL now documents this distinct feature).
- [Workers limits](https://developers.cloudflare.com/workers/platform/limits/).
- [npm registry API](https://github.com/npm/registry/blob/main/docs/REGISTRY-API.md) and [node-semver](https://github.com/npm/node-semver).
