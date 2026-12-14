# Contributing to hexo-theme-redefine

Thank you for considering contributing to hexo-theme-redefine! We appreciate your time and effort to make our theme better.

Before you start, please make sure you read the [README](README.md) and familiarize yourself with the project.

## Getting Started

To start contributing to hexo-theme-redefine, please follow these steps:

Use pnpm `11.20.0` and Node.js 24.x. Demo and docs deployments both pin
Wrangler `4.170.0`.

1. Fork the [repository](https://github.com/EvanNotFound/hexo-theme-redefine) on GitHub.
2. Clone your forked repository to your local machine.
3. Install the workspace dependencies from the repository root:

   ```sh
   pnpm install --frozen-lockfile
   ```

4. Make your changes in the package that owns them and test them locally.
5. Commit your changes and push them to your forked repository.
6. Create a pull request (PR) on GitHub to **`main`**.

## Repository Areas

- The root package is the published Hexo theme. Theme code lives in
  `source/`, `scripts/`, `layout/`, `languages/`, and `_config.yml`.
- `dev/site/` is a private Hexo demo-site workspace package. Its posts,
  pages, and fixtures are committed validation content.
- `docs/` is a private Next.js and Fumadocs workspace package. Its detailed
  contribution rules are in `docs/AGENTS.md`.

Use `pnpm dev` from the repository root to preview theme changes at
`http://127.0.0.1:4000`. This resets generated Hexo state, links the current
theme into the demo site, starts Hexo, and watches browser JavaScript and CSS.
Refresh the browser manually after JavaScript changes.

For docs work, use the package scripts from `docs/` or their root equivalents:

```sh
pnpm --dir docs dev
pnpm --dir docs check
pnpm --dir docs build
```

Documentation changes under `docs/content/docs/**` must update both `zh` and
`en` unless the task explicitly allows a single locale. Treat `zh` as the
canonical version and keep matching `meta.json` navigation files aligned.

## GitHub Actions

The seven workflows keep checks, previews, staging, and releases independent:

| File | Workflow | Responsibility |
| --- | --- | --- |
| `pr-checks.yml` | PR Checks | Run `pnpm check` and reject committed build artifacts |
| `pr-demo-build.yml` | Build Demo Preview | Build the static demo without deployment credentials |
| `pr-demo-deploy.yml` | Deploy Demo Preview | Deploy that artifact with trusted `main` tooling after checking the current PR, repository, branch, and SHA |
| `pr-docs.yml` | Docs Checks and Preview | Check and package docs; deploy runtime previews only for same-repository PRs |
| `staging.yml` | Deploy Staging | Independently build and deploy affected demo/docs Previews on `main` |
| `release.yml` | Release | Validate and publish stable tags, then deploy production |
| `stale-issues.yml` | Close Inactive Issues | Close inactive questions |

PR workflows use package-specific path filters. Theme checks include languages,
all source assets, demo fixtures, tests, and build tooling. Demo preview builds
run independently of theme checks. Forks can receive static demo previews;
their runtime docs code is never deployed.

Staging compares the push's before and after commits, including multi-commit
pushes and deleted files. Theme/demo changes select the demo; docs changes select
docs. Shared `package.json`, lockfile, workspace configuration, and staging
workflow/routing-script changes select both. Root README or CONTRIBUTING changes
select neither. Each service queues deployments separately without cancellation.
Under that lock, a fresh diff against `main` skips output superseded by changes
to the same service; later demo-only pushes do not discard outstanding docs.
Builds run independently. The shared path rules live in
`.github/scripts/staging-paths.sh`. To rebuild, run **Deploy Staging**
from `main` and select `demo`, `docs`, or `both`.

Local composite actions in `.github/actions/build-demo/` and `build-docs/`
share build and artifact steps across PRs, staging, and releases. Checkout,
runtime setup, permissions, secrets, and deployment stay in the workflows.
The demo action clears generated Hexo state before generation; release builds
reuse the production theme assets created by `pnpm check`.

## Preview Release Notes

Release version bumps and tag creation remain manual. Before pushing a matching
version tag, generate and inspect the bilingual release-note preview locally:

Local and CI generation use the repository-pinned OpenCode 2 with GPT-6.1 Sol
(`openai/gpt-6.1-sol#high`). Provider settings still come from `RELEASE_LLM_URL`
and `RELEASE_LLM_KEY`.

```sh
RELEASE_LLM_URL=... RELEASE_LLM_KEY=... pnpm release:notes -- v2.10.0
pnpm release:notes:check
```

The target tag can be hypothetical. These commands only write the ignored
`release-notes.md`; they do not publish npm or CDN assets and do not create a
GitHub Release. A pushed exact stable `vX.Y.Z` tag matching `package.json`
runs `release.yml`: exact tag validation, complete `pnpm check`, npm package
and docs checks, npm and Aliyun publication, then GitHub Release creation.
OpenCode failures fall back to GitHub-generated
notes. After npm, Aliyun, and GitHub Release publication complete, the release
can deploy both the stable demo and production docs from that tag and close
issues labeled `ready for release`.

`main` is the only long-lived branch. Relevant pushes update the named `Staging`
Preview under each of the two Workers, `redefine-demo` and `redefine-docs`.
GitHub deployment environments and job summaries expose Cloudflare's generated
Preview URLs. PRs use separate named `pr-N` Previews under the same Workers.
Both use `wrangler preview --ignore-base-config` without a Wrangler
environment; `--name Staging` or `--name pr-N` selects the Preview.
Workflows set `WRANGLER_OUTPUT_FILE_PATH` and read `.preview_urls[0]` from its
`type: "preview"` NDJSON record, keeping asset progress logs out of URL parsing.
Merges do not publish npm or update production. The stable demo at
`redefine.ohevan.com` and production docs at `redefine-docs.ohevan.com`
follow the latest successfully published stable tag. Their Workers remain
`redefine-demo` and `redefine-docs`.
Both demos serve built assets from their own checkout with CDN disabled.
The `dev/` directory remains development tooling and demo content.

Release runs are serialized. npm latest prevents older npm publication; completed
stable GitHub Releases decide demo/docs production eligibility and prevent
deployment rollbacks.
If deployment fails after publication, rerun failed jobs so successful publishing
jobs are not repeated.
The first tag containing these workflows activates the new flow; older tags
do not acquire it retroactively.

Before activating this flow, configure npm's trusted publisher with workflow
filename `release.yml`; verify existing Aliyun and Cloudflare repository Actions
secrets. Credentials are stored once in repository Actions secrets; deployment
environments control restrictions and approvals without duplicating secrets:

| GitHub environment | Rule type | Allowed ref | Deployment |
| --- | --- | --- | --- |
| `demo-production` | Tag | `v*` | Stable demo after completed release publication |
| `docs-production` | Tag | `v*` | Production docs after completed release publication |
| `demo-staging` | Branch | `main` | Named demo `Staging` Preview |
| `docs-staging` | Branch | `main` | Named docs `Staging` Preview |
| `demo-pr-preview` | Branch | `main` | Static PR artifact via trusted `workflow_run` |
| `docs-pr-preview` | Branch | `refs/pull/*/merge` | Same-repository PR runtime preview |

Existing top-level custom-domain routes set `previews_enabled: true`, retaining
the default `enabled: true` for a future authorized production release.
After domain attachment, native Preview URLs are `staging.redefine.ohevan.com`
and `staging.redefine-docs.ohevan.com`, with `pr-N` under each same base domain.
Attachment requires an initial Worker deployment. Migration bootstrap and domain
setup need explicit authorization; bootstrap uses the approved released version,
and subsequent production updates follow stable release tags. Existing `workers.dev`
Preview URLs remain usable; routes stay outside the `previews` block.
Existing standalone staging Workers remain untouched until replacements pass
live acceptance.

Store the shared `CLOUDFLARE_ACCOUNT_ID` and these two tokens once under
repository Settings → Secrets and variables → Actions:

| Worker | Token name | Repository secret | Used by |
| --- | --- | --- | --- |
| `redefine-demo` | `github-redefine-demo` | `CF_DEMO_TOKEN` | Demo release, staging and PR Previews |
| `redefine-docs` | `github-redefine-docs` | `CF_DOCS_TOKEN` | Docs release, staging and PR Previews |

Give each token **Workers Editor** scoped to its one existing Worker.
Workflows pass the selected secret as `CLOUDFLARE_API_TOKEN`, without falling
back to a broad token. Each service shares one token across deployment modes.
Create Workers and configure production domains separately with
appropriately privileged access before enabling CI deployment. Routine CI
credentials deploy to the prepared Workers; domain setup remains an operator task.

## Guidelines

We value your contributions and want to ensure they are appropriate for the project. Please follow these guidelines when contributing:

1. Use [GitHub issues](https://github.com/yourusername/yourthemename/issues) to report bugs, suggest new features, or ask questions.

2. Use descriptive commit messages and include references to related issues or PRs.

   Format:

   ```
   [section]: [brief info]
   ```

   For example:

   ```
   footer: optimize style
   ```

3. Do not commit generated assets (`source/js/build/**`, `source/css/build/**`) in ordinary PRs. PR CI rejects them. You can run `pnpm build` locally for verification; the output is generated locally or by release CI and is not committed to `main`.

4. Follow the existing code style and conventions.

5. Write clear and concise documentation for any changes you make. When
   changing the docs site, follow the bilingual and MDX rules in
   `docs/AGENTS.md`.

6. Test your changes locally and ensure they do not break the existing functionality.

## Code of Conduct

To ensure a welcoming and inclusive community, we adhere to the [Contributor Covenant Code of Conduct](CODE_OF_CONDUCT.md). Please read this before contributing.

## Contact

If you have any questions or need help with your contributions, please contact me at contact@ohevan.com.

Thank you for your contributions to hexo-theme-redefine!
