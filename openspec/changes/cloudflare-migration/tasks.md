The user authorized proposal and implementation commits. Commit the proposal separately, then deliver the following coherent outcomes. Live provisioning, deployments, DNS/secrets/dashboard changes, and retirement remain outside this work.

## 1. Documentation integration

- [x] 1.1 Upgrade to approved compatible patched Next.js 16.4.x with matching ESLint config and integrate supported OpenNext/Workers packaging with minimal caching, preserving docs behavior. Update contributor guidance, run docs check and report pre-existing failures, pass OpenNext production build and deployment dry-run; commit this outcome.

Validation: Next/eslint-config-next 16.4.6 + OpenNext 1.20.20 build and Wrangler 4.170.0 dry-run pass (4143.28 KiB gzip); docs typecheck passes, with the same six pre-existing lint errors. Node proxy remains experimental. All added release-age exceptions were removed; frozen install passes the original policy.

## 2. Demo deployments

- [x] 2.1 Replace Vercel demo packaging and branch/production/PR CI with Workers Static Assets and supported previews, retaining canonical build modes and straightforward trusted artifact deployment. Verify demo generation/mode and packaging/workflows, run root validation and report unrelated failures; commit this outcome.

Validation: packaging/mode tests, production build, preview/production generation and Workers dry-runs pass. Root `pnpm check` is blocked by the existing test expecting a dated URL for the undated `tab-folding-nesting-test.md` fixture. Docs typecheck passes; docs check reports six lint errors in untouched UI files.

## 3. Version API

- [x] 3.1 Import the unchanged sibling tracker/tests into a private native TypeScript Worker workspace with KV, compatible public reads/health, scheduled-only refresh, and honest startup failures. Pass tracker/handler tests, typecheck, and dry-run; document seeding and runtime limits and commit this outcome.

## 4. CI and contributor guidance

- [x] 4.1 Complete docs/API build/deploy CI with trusted-only runtime previews, update bilingual contributor guidance and agent instructions, remove owned Vercel deployment dependencies, and replace the fixture Blob link only if equivalence is verified (otherwise report the blocker). Validate affected workflows/packages and OpenSpec, provide operational prerequisites/rollback in conversation rather than a dedicated published guide without performing live actions, and commit this outcome.

Validation: final docs build packages its read-only cache (376 assets); Worker dry-run passes at 4164.89 KiB gzip. Workflow YAML and inline GitHub script syntax checks pass; these are not executed GitHub/cloud acceptance. Pinned Wrangler source confirms JSON `preview.urls[0]` and that `--ignore-base-config` affects Preview creation, not arbitrary existing secrets. Both fixture image URLs returned 404, so neither equivalence nor a replacement was established; retain links and report this cutover blocker. Live provisioning, deployments, runtime route acceptance, DNS/secrets changes and teardown remain unperformed.
