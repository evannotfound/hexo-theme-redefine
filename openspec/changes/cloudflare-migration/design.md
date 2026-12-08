## Context

The root is the published Hexo theme; `dev/site/` is its canonical demo and `docs/` is a private Next.js/Fumadocs workspace. The sibling `../redefine-version-api` contains a Next.js wrapper around a fetch-based tracker and Vercel KV storage. Its source remains unchanged by this migration.

`prod-deploy.yml` deploys `main`, `dev-deploy.yml` deploys `dev`, and the PR preview workflows split unprivileged generation from privileged `workflow_run` artifact deployment and commenting. Their Vercel packaging and aliases are platform dependencies, not part of the desired public contract. npm and Aliyun theme releases are unrelated and remain unchanged.

The user authorized the proposal and implementation commits. Commit these artifacts separately, then implement the stages below. This authorization does not include live rollout.

## Goals / Non-Goals

**Goals:**

- Independently deploy demo, docs, and API to Workers from the existing pnpm monorepo and GitHub Actions.
- Retain all four custom domains, docs behavior, canonical demo modes, and published API read contracts.
- Replace API HTTP refresh/VPS scheduling with scheduled-only refresh and preserve confirmed snapshot state.
- Make preview security, offline checks, operational prerequisites, cutover, and rollback explicit.

**Non-Goals:**

- Cloudflare Pages, Astro, vinext, static-export rewrites, docs UI redesign, or changing the default docs locale.
- A generic deployment framework, API framework, SQL store, distributed locking system, or speculative cache queues/Durable Objects.
- Fixing unrelated locale/route issues, changing CDN discovery, removing third-party Vercel links, or altering theme release publication.
- Live deployments, resource provisioning, DNS/secrets/dashboard edits, sibling-repository edits, or automatic teardown.

## Decisions

### 1. Keep service ownership and independent deployment

| Service | Owned source | Workers payload | Retained host |
| --- | --- | --- | --- |
| Production demo | root theme + `dev/site/` | generated Hexo static assets | `redefine.ohevan.com` |
| Branch demo | same source, preview mode | separate preview-target static assets | `redefine-preview.ohevan.com` |
| Documentation | `docs/` | OpenNext Worker + static assets | `redefine-docs.ohevan.com` |
| Version API | `services/version-api/` | native TypeScript Worker + KV binding | `redefine-version.ohevan.com` |

Use repository-managed Wrangler configuration and package scripts, not a combined Next.js application or dashboard-only build definition. Worker names and account/resource IDs must be confirmed before live use, not invented in the proposal.

The demo continues root install/build/link/generate, using `dev/site-mode.mjs`: deployed developer mode off; preview CDN off; production versioned CDN on. Serve its generated multipage HTML, directory indexes, assets, and custom 404 through Workers Static Assets, without an SPA fallback or unnecessary application Worker. Preserve the custom branch-preview host through a dedicated preview-target deployment; PR previews get Cloudflare-generated URLs.

### 2. Keep the docs runtime and use the smallest supported OpenNext setup

Upgrade `next` and `eslint-config-next` together from 16.1.1 to compatible patched 16.4.x. The user approved this adjustment after published npm metadata showed that OpenNext's proxy-supporting releases no longer accept 16.2.x; current OpenNext 1.20.20 requires Next >=16.4.5 and Wrangler ^4.148.0. Resolve and pin compatible versions against the actual peer range and shared lockfile, using sufficiently aged dependencies rather than expanding release-age bypasses. Retain Fumadocs core/UI 16.4.7 and MDX 14.2.5 unless the selected supported combination requires a coordinated change.

Preserve filesystem bilingual MDX, MDX configuration, the legacy redirect helper, Markdown rewrites/routes, `images.unoptimized`, Mandarin search behavior, and `next/og` social images. Preserve the Fumadocs locale behavior in `docs/src/proxy.ts` and the current default `en`; a fixed English redirect is not an equivalent replacement.

Follow OpenNext's Node-compatible Worker entry/assets setup. Its current support matrix marks Next.js Node middleware/proxy experimental since adapter 1.20.3: treat locale routing as an acceptance gate, not as a proven compatibility result. If the supported combination cannot preserve it, stop for a decision rather than changing user-visible routing.

For current build-time SSG without revalidation, prefer OpenNext's read-only Workers Static Assets incremental cache. This retains runtime route handlers; it is not `output: export`. Confirm the actual build's cache needs. Use a minimal R2 incremental cache only if those needs require a writable store; do not add queue/tag-cache/DO infrastructure without an existing revalidation requirement. Preserve immutable Next asset headers. Do not copy unused image bindings when image optimization remains disabled.

### 3. Use current Workers Previews, not aliased production versions

Official documentation currently recommends Workers **Previews** for branches/PRs, requiring project-local Wrangler 4.135.0 or newer. They provide a stable Preview URL and a deployment-specific URL. Capture returned URLs for comments rather than synthesizing `workers.dev` names. Do not retain `vercel.app` aliases or use `versions upload --preview-alias` as branch isolation: Version URLs run against the uploaded version's production resources.

Use named PR Previews for the static demo and retain the separate branch-demo custom host described above. No Pages project is introduced. Pin the supported CLI and verify static-only artifact packaging in offline checks; do not prescribe an unverified flag sequence here.

Previews are not a blanket sandbox for secrets: KV/R2 need explicit separate resources, service bindings target deployed Workers, and Cron Triggers target production, not Previews. Docs runtime previews are limited to trusted or explicitly approved code with isolated bindings and no production secrets. Check OpenNext self-reference behavior before enabling them; if the adapter needs a deployed self-reference, use an isolated non-production Worker environment rather than pointing at production. The API has no automatic public fork deployment and no preview HTTP refresh workaround.

### 4. Preserve the GitHub Actions trust boundary

Continue unprivileged PR builds with no Cloudflare credentials. A privileged deployment checks the originating workflow/repository, successful run, PR identity and head SHA, and artifact provenance; it uses trusted base-branch deployment configuration and pinned tooling. The SHA identifies the artifact, not executable code to check out in a credentialed job.

For fork demo previews the only PR-controlled input to the deploy job is generated static content. Do not execute its scripts, install its dependencies, load its deployment configuration, or honor executable hooks. Extract only the static artifact payload into the trusted deployment path. Platform control files must be governed by the trusted packaging policy, not allowed to supply arbitrary deployment settings.

Keep build and deploy jobs distinct for trusted runtime artifacts as well. Run metadata and artifact selection must prevent stale workflow results from replacing a newer PR preview. Comment the actual Cloudflare Preview/deployment URL. Use narrowly scoped Cloudflare credentials only at the deploy boundary; do not give forks production bindings. Runtime previews need a separate trust decision, even though static artifact upload is allowed.

### 5. Port the version service, not its Next.js shell

Import the tracker and existing Node tests, retaining npm and all five CDN providers (`staticfile`, `bootcdn`, `zstatic`, `cdnjs`, `npmMirror`), candidate selection, two attempts per request, retry delay, timeout behavior, and `toLegacyVersionInfo`. Native Worker fetch and scheduled entrypoints are sufficient. The root page can be static identifying text and the existing repository link, without React.

Store JSON under `versionSnapshot:v3` in Workers KV. Preserve `npm { version, checkedAt }`, each CDN's `version`, `state` (`current|behind|unknown`), `checkedAt`, `confirmedAt`, `source`, and top-level `updatedAt`. Keep confirmed versions and timestamps through unknown checks. Legacy booleans compare confirmed versions with npm regardless of `unknown` state.

Keep `GET /api/info`, `/api/v2/info`, `/api/v3/info`, and `/api/health` on the existing domain. The specs give exact response contracts. All version read routes return an honest 503 when the snapshot is missing during startup, rather than null-valued success. Keep reads uncached at the HTTP layer so health ages normally; KV's own propagation can take 60 seconds or more and is acceptable for five-minute polling. Do not add an additional application cache.

Seed the existing v3 snapshot before cutover, preserving confirmed values rather than rediscovering them from an empty store. The target does not need old per-field Redis keys or Vercel KV credentials. Use the scheduled handler for `*/5 * * * *` (UTC); no target `/api/refresh` mutation route or `CRON_SECRET`. Read the previous snapshot, build completely, then write once. A failed refresh must leave the old snapshot and timestamp unchanged and surface as a failed scheduled invocation; individual CDN uncertainty still follows existing tracker behavior.

### 6. Budget the unchanged polling algorithm honestly

The source makes four asset-provider tracks concurrently, followed by cdnjs, after npm metadata. With a previous cdnjs version, the maximum logical fetch attempts are `2 + (4 × 10 × 2) + (10 × 2) = 102`, excluding redirects and KV operations. First-time cdnjs discovery instead yields at most 84 attempts. A free-plan 50-subrequest budget is insufficient; an appropriately provisioned paid plan is a cutover prerequisite, not a reason to silently shrink the algorithm.

The timer/retry envelope along the longest sequential path is approximately `10.2 + 102 + 102 = 214.2` seconds, below the five-minute interval and the documented 15-minute scheduled wall-time limit. This is **not** a proven total bound: `request()` clears its abort timer after response headers and JSON body reads occur afterward; storage/body/redirect overhead is not bounded by that calculation. Record this limitation and check representative worst-case behavior before rollout. Do not assume Cron provides mutual exclusion or add a locking framework. If the preserved algorithm cannot fit the selected runtime/interval, bring the evidence back for an explicit adjustment before cutover.

### 7. Complete the Vercel exit without indiscriminate removal

Replace Vercel-specific CLI/action usage, tar layout, credentials, aliases, and owned deployment configuration. Inventory docs/API dashboard Git connections and disable old automatic deployment only during an approved transition; repository files cannot prove their current settings.

The Vercel Blob URL at `dev/site/source/_posts/theme-demo-basic.md:93` is a demo fixture dependency, not verified owned infrastructure. Verify an equivalent replacement (the nearby `storage.ohevan.com` URL is only a candidate), or obtain approval to remove it, before declaring the exit complete. If neither is possible, retain the link and report the blocker. External examples, people's Vercel sites, and third-party documentation references are not migration targets.

Update contributor guidance in English and Chinese and applicable `AGENTS.md` files with ownership, commands, generated output, and preview restrictions. Provide operational prerequisites, cutover steps, and rollback instructions directly in conversation rather than publishing a dedicated bilingual cutover guide. Reuse the existing docs-guidance requirements rather than duplicating them as a new capability.

## Risks / Trade-offs

- [Experimental docs proxy support or unsupported bundle dependencies] → select supported patched versions, run docs checks/OpenNext build/dry-run, and gate rollout on explicitly approved routing acceptance; do not silently rewrite locale behavior.
- [OpenNext cache/preview self-reference incompatibility] → keep SSG caching minimal, verify required bindings, and use isolated deployed environments if Previews cannot preserve adapter semantics.
- [Untrusted preview code reaches credentials or production data] → static-data-only fork deploys, trusted tooling/config, provenance validation, and separately approved isolated runtime previews.
- [KV eventual consistency and possible Cron overlap] → accept propagation lag, seed confirmed state, retain last-good snapshots, and document that this is not transactional storage or guaranteed single execution.
- [Tracker exceeds free budget or nominal timing estimate] → require paid capacity and assess real bounded behavior; pause if algorithm/runtime changes are needed.
- [Premature removal makes rollback impossible] → leave old resources and scheduler recoverable until separately approved cutover/retirement; coordinate scheduler transition without two writers to the target store.
- [Unknown account/dashboard/asset state] → list the missing facts as blockers, never fabricate IDs or claim an unverified replacement is equivalent.

## Migration Plan

### Reviewable code stages

1. Create the authorized standalone proposal commit.
2. Commit docs upgrade/OpenNext integration and its contributor guidance.
3. Commit demo static deployment packaging and safe PR/branch/production CI replacement.
4. Commit the version API workspace, tracker/tests import, KV integration, and scheduled-only entrypoint.
5. Commit remaining docs/API deployment CI, verified fixture-asset replacement if available, bilingual contributor guidance, and platform-dependency cleanup. Provide cutover instructions in conversation. Keep commits coherent if ordering needs minor adjustment; do not mix theme releases into this work.

### Checks before any rollout

- Demo: run focused mode/generation checks and root `pnpm check`; verify built/local preview assets, production CDN policy, and multipage/404 artifact packaging without live deployment.
- Docs: run `pnpm --dir docs check`, OpenNext production build, and deployment dry-run/bundle-size checks. These prove source/build compatibility, not live locale/search/image behavior.
- API: run preserved tracker tests and focused Worker handler tests using controlled fetch/storage/time inputs, plus package typecheck/lint and deployment dry-run. Cover v1/v2 exact output, v3 missing snapshot, health failures, scheduled persistence, no write on refresh failure, and no HTTP refresh.
- CI: check workflow structure and exercise artifact/provenance packaging at the trust boundary; reject PR-supplied executable config and stale artifacts. Leave npm/Aliyun behavior intact.
- Do not start servers or browsers by default. Only when explicitly approved, conduct targeted runtime route acceptance for locale redirects, representative English/Chinese docs, Mandarin search, Markdown endpoints, social images, demo deep links/404s, API read routes, and Cron success/failure. Record runtime results separately from build/dry-run evidence.

### Separately approved operational cutover

After code review/checks and explicit operational approval: confirm account/zone permissions, domains, plan and isolated resources; deploy non-production candidates; seed the existing API snapshot through an approved operator procedure; wait for KV propagation and successful scheduled updates; perform the approved runtime acceptance; then switch each retained custom domain. Transition the VPS scheduler to Cloudflare scheduling deliberately, accounting for Cron propagation (documented up to 15 minutes) and rollback. GitHub deployment environments and required credentials are operator setup prerequisites.

Keep the previous Vercel deployments, snapshot, and scheduler configuration recoverable during an agreed observation window. Rollback restores the prior domain routing/deployments and scheduler if required; preserve the new snapshot for diagnosis and do not delete either store. Freeze/archive the sibling repository, disconnect old Git integrations, revoke obsolete secrets, and retire Vercel/VPS resources only with a further explicit approval after acceptance. Those actions are not automatic implementation tasks.

## Open Questions

- Which Cloudflare account/zone, Worker names, token scope, plan, and KV namespace will be used? Is R2 actually required by the docs build, and which isolated preview resources are approved?
- What docs/API Vercel dashboard branch/Git connections exist today, and when may they be disabled? What approval/environment gates should activate the replacement workflows?
- Can the selected OpenNext/Wrangler combination serve this docs app's proxy, social images, tokenizer, and preview self-reference without behavior changes? Exact dependency pins are resolved during implementation.
- What approved asset replaces the Blob URL, or may that example be removed?
- Who will export/seed the existing snapshot and approve runtime acceptance, domain cutover, observation window, rollback, and eventual retirement? No credentials or live access are requested for proposal creation.
- Does representative runtime timing confirm sufficient margin for the unchanged tracker, including bodies and storage? If not, schedule/algorithm changes require a new decision.

## References

Official documentation consulted on 2026-12-08; implementation must recheck version-sensitive details:

- [OpenNext support matrix](https://opennext.js.org/cloudflare), [setup](https://opennext.js.org/cloudflare/get-started), and [caching](https://opennext.js.org/cloudflare/caching).
- [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/).
- [Workers Previews](https://developers.cloudflare.com/workers/previews/), [workflow comparison](https://developers.cloudflare.com/workers/previews/compare-workflows/), and [resource isolation/limitations](https://developers.cloudflare.com/workers/previews/resources/).
- [Version URLs](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/) (the former `/workers/configuration/previews/` URL now documents this distinct feature).
- [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [KV consistency](https://developers.cloudflare.com/kv/concepts/how-kv-works/), and [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/).
