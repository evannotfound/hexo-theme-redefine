# Maintaining Redefine

Use this guide for staging, deployment setup, and stable releases. For local
development and pull requests, see [CONTRIBUTING.md](CONTRIBUTING.md).
Run commands from the repository root unless stated otherwise.

## Deployment Targets

`main` is the only long-lived branch. Relevant pushes update named `Staging`
Previews. PRs use named `pr-N` Previews. Production follows the latest
successfully published stable `vX.Y.Z` release, built from its tag.

| Service | Worker | Production domain | Configuration |
| --- | --- | --- | --- |
| Demo | `redefine-demo` | `redefine.ohevan.com` | [dev/site/wrangler.jsonc](dev/site/wrangler.jsonc) |
| Docs | `redefine-docs` | `redefine-docs.ohevan.com` | [docs/wrangler.jsonc](docs/wrangler.jsonc) |

Use these two Workers for production and Previews. Previews use the `previews`
block, with assets at the top level and production routes outside that block.
Both packages pin Wrangler `4.170.0`.

Production custom-domain routes retain `enabled: true` (the default) and set
`previews_enabled: true`. Once attached, they provide
`staging.redefine.ohevan.com`, `staging.redefine-docs.ohevan.com`, and `pr-N`
hosts under the respective base domains. Existing `workers.dev` Preview URLs
remain usable. Use the URL returned by the deployment.

## Credentials and Approvals

Store credentials once under repository **Settings → Secrets and variables →
Actions**. Keep the shared `CLOUDFLARE_ACCOUNT_ID` and these Worker-scoped tokens.

| Worker | Token name | Repository secret |
| --- | --- | --- |
| `redefine-demo` | `github-redefine-demo` | `CF_DEMO_TOKEN` |
| `redefine-docs` | `github-redefine-docs` | `CF_DOCS_TOKEN` |

Give each token **Workers Editor** scoped to its one existing Worker.
Workflows export the selected secret as `CLOUDFLARE_API_TOKEN` for production,
staging, and PR Previews. Never fall back to a broad token.

GitHub deployment environments control allowed refs and approvals without
duplicating secrets. Configure these exact restrictions.

| GitHub environment | Rule type | Allowed ref | Deployment |
| --- | --- | --- | --- |
| `demo-production` | Tag | `v*` | Stable demo after completed publication |
| `docs-production` | Tag | `v*` | Production docs after completed publication |
| `demo-staging` | Branch | `main` | Demo `Staging` Preview |
| `docs-staging` | Branch | `main` | Docs `Staging` Preview |
| `demo-pr-preview` | Branch | `main` | Static PR artifact via trusted `workflow_run` |
| `docs-pr-preview` | Branch | `refs/pull/*/merge` | Same-repository PR runtime preview |

Obtain explicit approval for manual live deployments. Worker creation and
production-domain attachment require separate authorization and appropriately
privileged access. Routine CI tokens only deploy to prepared Workers. Domain
attachment requires an initial Worker deployment. Use an explicitly approved
released version for bootstrap, then stable tags for production updates.

For release publication, configure npm's trusted publisher with workflow filename
`release.yml`. The npm job uses `id-token: write` for provenance. Keep Aliyun
secrets `ALI_ENDPOINT`, `ALI_ACCESSKEYID`, `ALI_ACCESSKEYSECRET`, and `ALI_BUCKET`
in repository Actions secrets. Optional release-note generation uses
`RELEASE_LLM_URL` and `RELEASE_LLM_KEY`.

Keep GitHub permissions in the owning workflows. Checks use read access,
PR comments need issue/PR write access, GitHub Release creation needs
`contents: write`, and release issue closure needs `issues: write`.

## Builds and Packaging

The shared [demo action](.github/actions/build-demo/action.yml) and
[docs action](.github/actions/build-docs/action.yml) build artifacts for PRs,
staging, and releases. Checkout, runtime setup, permissions, secrets, and
deployment stay in the workflows.

- For the demo, build production theme assets, reset generated Hexo state, link the
  theme, and generate `dev/site/public/`. Upload it as `demo-static`. Release
  generation reuses assets from `pnpm check` and resets test configuration so
  optional/development fixtures cannot leak into the deployed demo.
- For docs, run `pnpm --dir docs check`, `pnpm --dir docs build:worker`, then
  `pnpm --dir docs deploy:check`. Upload all of `docs/.open-next/` as
  `docs-worker`, including hidden files and the read-only static cache.

All deployed demos use the tracked demo settings, with developer mode and CDN
disabled. Templates and built assets come from the same checkout.

Run these commands to check demo packaging locally.

```sh
pnpm clean
pnpm build
node dev/link-theme.mjs
pnpm --dir dev/site exec hexo generate
node dev/prepare-demo.mjs
pnpm --dir dev/site deploy:check
```

`dev/prepare-demo.mjs` packages regular files into ignored
`dev/site/.cloudflare/static/`, rejects symlinks, and excludes platform control
files. Do not edit generated theme assets, demo output, `.open-next/`,
`.cloudflare/`, or `.wrangler/` state. A dry run validates local packaging.

## PR Previews

[Build Demo Preview](.github/workflows/pr-demo-build.yml) runs without deployment
credentials. [Deploy Demo Preview](.github/workflows/pr-demo-deploy.yml) runs
through `workflow_run` on trusted `main`, verifies the current open PR's base,
head repository, branch, and SHA, and downloads `demo-static` from that exact
successful run.

Keep privileged demo deployment restricted to generated static files and trusted
tooling/configuration. Never execute PR-provided scripts, dependencies, or
configuration with deployment credentials. Forks may receive static demo
previews. [Docs Checks and Preview](.github/workflows/pr-docs.yml) deploys runtime
code only for same-repository PRs.

Workflows name each Preview `pr-N` and expose its returned URL in the deployment
environment and job summary. Demo previews also update a PR comment.

## Staging

[Deploy Staging](.github/workflows/staging.yml) compares the entire push,
including multiple commits and deleted files. Theme/demo changes select the
demo. Docs changes select docs. Shared package, lockfile, workspace, and staging
workflow/routing-script changes select both. Root README and CONTRIBUTING changes
leave staging unchanged. Routing rules live in
[staging-paths.sh](.github/scripts/staging-paths.sh).

Builds run independently. Deployments queue separately per service without
cancellation. Under the deployment lock, a fresh diff against current `main`
skips output superseded by later changes to that service.

To rebuild, run **Deploy Staging** in GitHub Actions from `main` and select
`demo`, `docs`, or `both`. Check the deployment URL in the job summary.

For an approved manual Preview deployment, prepare the relevant build above,
export `CLOUDFLARE_ACCOUNT_ID` and the service's token as
`CLOUDFLARE_API_TOKEN`, then run from `dev/site` or `docs`.

```sh
pnpm exec wrangler preview --name Staging --ignore-base-config
```

PRs use `--name pr-N`. Keep `--ignore-base-config` so Previews use local
configuration without Dashboard Base settings or production routes.
Workflows set `WRANGLER_OUTPUT_FILE_PATH` and extract the returned URL from
its NDJSON output.

```sh
jq -er 'select(.type == "preview") | .preview_urls[0]' "$WRANGLER_OUTPUT_FILE_PATH"
```

## Release a Stable Version

1. Bump `package.json` manually. Choose an exact stable `vX.Y.Z` tag matching
   that version.
2. Run `pnpm check` and the docs checks/Worker packaging commands above.
   CI also verifies the npm package contains production assets, lazy chunks,
   and source maps.
3. Preview and review the bilingual release notes with the target version
   (the tag need not exist yet).

   ```sh
   RELEASE_LLM_URL=... RELEASE_LLM_KEY=... pnpm release:notes -- v2.10.0
   pnpm release:notes:check
   ```

   These commands only write ignored `release-notes.md`. CI falls back to
   GitHub-generated notes if generation or validation fails.
4. Commit the version change and push the matching tag when ready to publish.
   [Release](.github/workflows/release.yml) validates the tag/package match,
   runs complete theme and docs checks, and builds both deployment artifacts
   from the tag.
5. Wait for npm and Aliyun publication, then GitHub Release creation. Only
   after that chain completes do stable demo/docs deployments and closure of
   issues labeled `ready for release` run. Deployment jobs use their respective
   production environments and approvals.

Releases run one at a time. CI checks npm's `latest` tag before publishing.
Only the latest completed stable GitHub Release can deploy to production.
If a newer version has reached npm but its GitHub Release is still pending,
you can still retry the current release's deployment.

Production jobs deploy the checked artifacts with `pnpm --dir dev/site deploy`
and `pnpm --dir docs deploy`. Keep production updates tied to the released tag.

## Recover a Failed Release

Inspect the failed job before retrying. If deployment fails after publication,
use GitHub's **Re-run failed jobs** so successful publishing jobs are not
repeated. Production jobs recheck the latest completed stable release before
deploying. Older releases are skipped. Release issue closure updates its
existing comment on retries.

For a blocked deployment, check the job's environment approval, allowed ref,
and service-specific token mapping above. Keep those restrictions and release
freshness checks in place when recovering.
