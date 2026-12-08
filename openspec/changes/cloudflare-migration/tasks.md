The user authorized proposal and implementation commits. Commit the proposal separately, then deliver the following coherent outcomes. Live provisioning, deployments, DNS/secrets/dashboard changes, and retirement remain outside this work.

## 1. Documentation integration

- [x] 1.1 Upgrade to approved compatible patched Next.js 16.4.x with matching ESLint config and integrate supported OpenNext/Workers packaging with minimal caching, preserving docs behavior. Update contributor guidance, run docs check and report pre-existing failures, pass OpenNext production build and deployment dry-run; commit this outcome.

Validation: Next/eslint-config-next 16.4.6 + OpenNext 1.20.20 build and Wrangler 4.170.0 dry-run pass (4143.28 KiB gzip); docs typecheck passes, with the same six pre-existing lint errors. Node proxy remains experimental. All added release-age exceptions were removed; frozen install passes the original policy.

## 2. Demo deployments

- [x] 2.1 Replace Vercel demo packaging and branch/production/PR CI with Workers Static Assets and supported previews, retaining canonical build modes and straightforward trusted artifact deployment. Verify demo generation/mode and packaging/workflows, run root validation and report unrelated failures; commit this outcome.

Validation: packaging/mode tests, production build, preview/production generation and Workers dry-runs pass. Root `pnpm check` is blocked by the existing test expecting a dated URL for the undated `tab-folding-nesting-test.md` fixture. Docs typecheck passes; docs check reports six lint errors in untouched UI files.

## 3. Direct theme checks

- [x] 3.1 Replace the theme API call with bounded npm latest/semver checks and configured-CDN installed-version production JS/CSS probes, sharing rendered URL resolution. Verify semantic precedence, informational independent failures, disabled CDN, custom parity, missing/unknown states and deadlines without live network; run theme build/generation checks and commit this outcome.

Validation: 14 focused helper/version-check tests and the production build pass on Node 24.19.0. Controlled generation succeeds for default, optional, and developer configurations; the existing optional test still expects a dated URL for the undated nesting fixture.

## 4. CI and contributor guidance

- [x] 4.1 Complete docs build/deploy CI with trusted-only runtime previews, update bilingual contributor guidance and agent instructions, remove owned demo/docs Vercel deployment dependencies, and replace the fixture Blob link only if equivalence is verified (otherwise report the blocker). Validate affected workflows/packages and OpenSpec, provide operational prerequisites/rollback in conversation rather than a dedicated published guide without performing live actions, and commit this outcome.

Validation: final docs build packages its read-only cache (376 assets); Worker dry-run passes at 4164.89 KiB gzip. Workflow YAML and inline GitHub script syntax checks pass; these are not executed GitHub/cloud acceptance. Pinned Wrangler source confirms JSON `preview.urls[0]` and that `--ignore-base-config` affects Preview creation, not arbitrary existing secrets. Both fixture image URLs returned 404, so neither equivalence nor a replacement was established; retain links and report this cutover blocker. Live provisioning, deployments, runtime route acceptance, DNS/secrets changes and teardown remain unperformed.

## 5. Standalone API deprecation

- [x] 5.1 Remove the newly added API Worker/workflow/workspace and API-only dependencies, align active artifacts to demo/docs-only Cloudflare migration, and add the bilingual notice in the existing migration guide. Validate docs, lockfile and OpenSpec; commit separately without touching the live API, VPS, sibling repository, or unrelated staged work. Retirement timing remains undecided.

Validation: frozen install under the unchanged dependency policy, docs typecheck, and strict OpenSpec validation pass. Docs check still reports six existing lint errors and one warning in untouched files. Prettier reports existing formatting differences elsewhere in both migration pages; the new notice sections pass formatting independently, without reformatting unrelated content.
