# AGENTS.md

This pnpm monorepo contains the published Hexo theme, a private Hexo demo, and
a private Next.js documentation site. Work from the repository root unless a
package-specific command says otherwise.

## Scope and ownership

- Root theme: `_config.yml`, `languages/`, `layout/`, `scripts/`, and `source/`.
- Demo fixtures and site configuration: `dev/site/`. Never edit the generated
  link at `dev/site/themes/redefine/`.
- Demo deployments use Workers Static Assets via
  `dev/site/wrangler.jsonc` and Wrangler `4.170.0`, pinned in both demo and docs.
  `dev/prepare-demo.mjs` packages generated regular files into ignored
  `dev/site/.cloudflare/static/`; privileged PR deploys must use trusted tooling
  and configuration, never PR-provided executable code.
- Theme update/CDN checks belong in `scripts/events/welcome.js`: query npm
  latest with semver and probe only the configured CDN's installed-version
  production JS/CSS entries. Keep failures informational and requests bounded,
  without retries or provider switching. Test with controlled network inputs.
  The standalone API is deprecated, not a Cloudflare migration target; leave
  its live service and sibling repository untouched pending separate retirement.
- Theme defaults belong in the root `_config.yml`. Keep
  `dev/site/_config.redefine.yml` limited to intentional demo-only overrides;
  do not copy unchanged defaults into it.
- Documentation content: `docs/content/docs/{zh,en}/`; documentation app code:
  `docs/src/`. Follow `docs/AGENTS.md` for all `docs/**` work.
- Docs Worker packaging uses `pnpm --dir docs build:worker` followed by
  `deploy:check`; `.open-next/` includes its read-only static cache and must not
  be committed. Production docs follow the latest successfully published stable
  tag; relevant `main` pushes update the named `Staging` Preview. Docs PR runtime
  previews are same-repository only.
- Keep changes in the owning package. For cross-package behavior, run each
  affected package's checks.
- Use pnpm `11.20.0` and Node.js 24.x.
  Change dependencies in the owning `package.json`; let pnpm update the
  root `pnpm-lock.yaml`.
- Credentials are stored once in repository Actions secrets. Deployment
  environments control branch/tag restrictions and approvals.
  Export the selected Worker-scoped secret as `CLOUDFLARE_API_TOKEN`:
  `CF_DEMO_TOKEN` for all `redefine-demo` deployments and
  `CF_DOCS_TOKEN` for all `redefine-docs` deployments, including Previews.
  Keep the shared `CLOUDFLARE_ACCOUNT_ID`; never fall back to a broad token.
  Token names are `github-redefine-demo` and `github-redefine-docs`, each with
  Workers Editor scoped to its one existing Worker. Worker creation and
  domain setup are separate operator tasks with appropriate privileges.

## Worktree workflow

- For isolated work, use a detached worktree instead of creating a task branch.
  After finishing and verifying the edits, merge the worktree commit directly
  into the main development branch (`main`), switch back to the main repository
  worktree, and remove the temporary worktree. The agent is responsible for
  cleaning up the worktree after the feature has been merged.

## Documentation is part of the change

- When adding a configuration option, adding a user-visible feature, or
  changing/removing existing behavior, update the relevant documentation in
  the same change whenever users or contributors need to know about it. Do not
  leave documentation as an assumed follow-up.
- User docs are bilingual under `docs/content/docs/{zh,en}/`. Keep the two
  locales aligned and treat `zh` as canonical unless the task explicitly limits
  locale scope. Update the matching `meta.json` when adding or moving pages.
- Update developer docs when commands, package boundaries, build output, or
  contributor workflows change. Update this file and nested `AGENTS.md` files
  when agent guidance changes.

## Commands and verification

- Install: `pnpm install --frozen-lockfile`.
- Theme source or configuration: `pnpm build` creates all production assets.
- Theme tests: `pnpm test` uses Node's built-in test runner, builds production
  assets, tests Hexo helpers, and generates the canonical demo site with default
  and optional feature configurations.
- Theme validation: `pnpm check` runs the tests and production build.
- Generated theme and demo output: `pnpm clean` removes all generated theme
  assets and demo state.
- Interactive theme preview: `pnpm dev` serves Hexo at
  `http://127.0.0.1:4000`, resets and links the demo site, and watches CSS and
  an unminified development JavaScript bundle. Refresh the browser manually
  after JavaScript changes.
- One-off demo generation: run `pnpm clean`, `pnpm build`,
  `node dev/link-theme.mjs`, then `pnpm --dir dev/site exec hexo generate`.
- Demo-only change: use the one-off generation above or `pnpm dev`.
- Docs code or MDX: run `pnpm --dir docs check`. The docs package has no test
  runner or single-test command.

## Theme implementation

- Browser JavaScript under `source/js/**` uses ES modules. Hexo integration
  under `scripts/**` uses CommonJS, starts with `"use strict";`, and registers
  through `hexo.extend.*` APIs.
- Keep required Hexo entries at the `layout/` root, reusable rendered partials
  in `layout/components/`, and route-owned markup in `layout/pages/`. Retain
  subdirectories only for cohesive multi-file families such as comments, home,
  and post. Custom page layouts are selected only by documented `template`
  front matter and dispatched explicitly in `layout/pages/router.ejs`.
- Core CSS and Tailwind input is `styles/theme.css`. Keep global and rendered
  content rules in `styles/base/`, focused theme rules in `styles/components/`,
  and optional third-party assets in `styles/plugins/`. Import core files
  explicitly; plugin files are copied as named assets and loaded conditionally.
- The theme no longer uses Stylus or a consumer stylesheet renderer. Do not add
  `.styl` inputs or configuration-time CSS compilation.
- Use Tailwind's default spacing and border-radius scales for theme-owned
  layout. Do not introduce parallel fixed scales or override the `--radius-*`
  namespace.
- Add theme defaults to `_config.yml`. If browser code needs a value, also
  export it through `scripts/config-export.js` and consume it with a default.
- Add user-facing theme strings to the relevant files under `languages/`.

## Generated files

Do not edit generated output directly:

- Theme builds: `source/css/build/theme.css`,
  `source/css/build/plugins/`, and `source/js/build/`.
- Demo state: `dev/site/_multiconfig.yml`, `dev/site/db.json`,
  `dev/site/public/`, and `dev/site/themes/`.
- Docs output: `docs/.source/`, `docs/.next/`, `docs/out/`,
  `docs/next-env.d.ts`, `docs/.open-next/`, and `docs/.wrangler/`.
- Demo deployment state: `dev/site/.cloudflare/` and `dev/site/.wrangler/`.
- Release-note preview: `release-notes.md`.

Build outputs may be generated for verification, but ordinary PRs must not
commit `source/css/build/` or `source/js/build/`; CI rejects them.

## Release and contribution

- `main` is the only long-lived branch; pull requests target `main`. The `dev/`
  directory remains local tooling and demo content.
- Keep seven workflows: `pr-checks.yml`, `pr-demo-build.yml`,
  `pr-demo-deploy.yml`, `pr-docs.yml`, `staging.yml`, `release.yml`, and
  `stale-issues.yml`. Share build/artifact steps through the local `build-demo`
  and `build-docs` actions; keep checkout, setup, permissions, and deployment
  secrets visible in workflows. Demo builds remain independent of theme checks.
- `staging.yml` selects services from the complete push diff, including deleted
  files. Shared package/lock/workspace changes select both; root README and
  CONTRIBUTING changes select neither. Manual dispatch is main-only and selects
  demo, docs, or both. Reuse `.github/scripts/staging-paths.sh` for routing and
  freshness checks. Builds do not cancel one another; per-service deploy groups
  use `queue: max` without cancellation. Check changes since the build against
  current `main` under the lock, skipping only superseded output for that service.
- Relevant pushes to `main` deploy named demo and docs `Staging` Previews.
  They do not publish npm or update the stable demo or production docs.
- `release.yml` validates exact stable `vX.Y.Z` tags, runs complete `pnpm check`,
  checks package contents and docs, publishes npm and Aliyun, then creates the
  GitHub Release. Stable demo and
  production docs deployment and ready-for-release issue closure follow that
  completed publication chain. Both production sites build from the release
  tag. Each demo serves local assets from its own checkout.
  Reuse the assets from `pnpm check`; reset generated Hexo state before building
  the release demo so optional/development test configuration cannot leak.
- Release runs are serialized. npm latest prevents older npm publication; the
  latest completed stable GitHub Release controls demo and docs production
  deployment to prevent rollback. Use GitHub's
  "Re-run failed jobs" option to retry deployment without rerunning successful
  publication jobs.
- GitHub deployment environments use these exact restrictions:

  | Environment | Rule type | Allowed ref |
  | --- | --- | --- |
  | `demo-production` | Tag | `v*` |
  | `docs-production` | Tag | `v*` |
  | `demo-staging` | Branch | `main` |
  | `docs-staging` | Branch | `main` |
  | `demo-pr-preview` | Branch | `main` |
  | `docs-pr-preview` | Branch | `refs/pull/*/merge` |

  Demo PR deployment runs through trusted `workflow_run` on `main`; docs PR
  runtime deployment accepts same-repository PRs only. These environments
  control restrictions and approvals, not duplicate copies of repository secrets.
- Use only Workers `redefine-demo` and `redefine-docs`. Production retains
  `redefine.ohevan.com` and `redefine-docs.ohevan.com`. Staging uses
  `wrangler preview --name Staging --ignore-base-config`; PRs use
  `--name pr-N` under the same top-level Worker, without a Wrangler environment.
  Capture generated Preview URLs for GitHub environments and summaries from
  `.preview_urls[0]` in the `type: "preview"` NDJSON record written to
  `WRANGLER_OUTPUT_FILE_PATH`, rather than console stdout.
  Keep assets at the top level and Preview-specific bindings in `previews`;
  production routes must not enter Preview configuration. Existing top-level
  custom-domain routes enable native Preview hosts with `previews_enabled: true`
  and retain production's default `enabled: true`. Once attached, they provide
  `staging.redefine.ohevan.com`, `staging.redefine-docs.ohevan.com`, and `pr-N`
  hosts under each base domain. Domain attachment requires an initial Worker
  deployment. Authorize migration bootstrap and domain attachment separately;
  use the approved released version for bootstrap and stable tags for updates.
  Existing `workers.dev` Preview URLs remain usable. Do not remove old staging
  resources before acceptance.
- Use Conventional Commits. Before writing a commit message, silently review
  the complete staged diff and identify its dominant purpose, affected logical
  component, behavior before and after, and significant supporting work.
  Distinguish the purpose from the implementation mechanism.
- Use `type: summary` or `type(scope): summary`, with an optional `!` for
  breaking changes. Choose one of `revert`, `fix`, `feat`, `perf`, `refactor`,
  `docs`, `style`, `test`, `chore`, or `ci` based on the dominant net effect.
  Use `feat` only for new or meaningfully expanded user-visible behavior;
  use `refactor` when existing behavior is substantially preserved while its
  implementation or organization changes.
- Keep the header at 74 characters or fewer, use imperative present tense,
  lowercase except for proper nouns, acronyms, product names, and issue
  references, and omit a final period and emojis. Use a kebab-case scope only
  when it is an established name for the affected component; otherwise omit
  the scope.
- Output plain text only: one header, optional bullets, and optional footers.
  Bullets must begin with `- `, describe meaningful outcomes rather than
  implementation inventories, and omit routine tests or documentation.
  Add `BREAKING CHANGE: ` or issue-closing footers only when supported by the
  diff or supplied metadata. Wrap every output line at 74 characters or fewer.
- Preview release notes with
  `RELEASE_LLM_URL=... RELEASE_LLM_KEY=... pnpm release:notes -- v2.10.0`, then
  run `pnpm release:notes:check`. This does not publish a release.
  Local and CI generation use the repository-pinned OpenCode 2 and
  `openai/gpt-6.1-sol#high`; CI retains GitHub-generated notes as its fallback.
- Release tags are `vX.Y.Z` and must match `package.json`; pushing one runs the
  release workflow. Version bumps and tag creation are manual.
