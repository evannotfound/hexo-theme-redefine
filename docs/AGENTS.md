# AGENTS.md

This directory is the private `redefine-docs` workspace package in the
monorepo. It is a Next.js 16 + Fumadocs docs site. The root `AGENTS.md`
describes workspace boundaries and shared workflows; use these notes for
docs-package implementation details.

## Project overview

- App router in `src/app` with route handlers and pages.
- Docs content lives in `content/docs/{zh,en}` as MDX.
- Fumadocs generates `.source` content during postinstall or typecheck.
- Styling uses Tailwind CSS imported by `src/app/[lang]/global.css`, with the
  Prettier Tailwind plugin.
- TypeScript is strict; prefer typed APIs.

## Commands

- Install deps from the repository root: `pnpm install --frozen-lockfile`
- When working from this directory, use `pnpm install` only when the lockfile
  is intentionally being updated.
- Dev server: `pnpm dev` (Next.js dev)
- Production build: `pnpm build`
- Workers bundle for production and Previews: `pnpm build:worker` (OpenNext)
- Workers packaging check: `pnpm deploy:check` (Wrangler dry-run; no upload)
- Both demo and docs pin Wrangler `4.170.0`. Keep Next.js and eslint-config-next
  at `16.4.6` and OpenNext at `1.20.20`; no framework or adapter replacement is
  part of this deployment migration.
- Live Workers deployment: `pnpm deploy` after a production bundle, only when
  explicitly authorized and account credentials/domain setup are ready.
- Live staging Preview: run `pnpm exec wrangler preview` with
  `--name Staging --ignore-base-config` after the Worker bundle,
  with the same authorization requirement. PR Previews use `--name pr-N`.
  Workflows read `.preview_urls[0]` from the `type: "preview"` NDJSON record
  in `WRANGLER_OUTPUT_FILE_PATH`; console stdout includes asset progress logs.
- Start prod server: `pnpm start`
- Lint: `pnpm lint` (eslint-config-next core-web-vitals)
- Typecheck: `pnpm typecheck` (fumadocs-mdx + next typegen + tsc)
- Validation: `pnpm check` (lint and typecheck)
- Postinstall hook: `pnpm postinstall` (runs `fumadocs-mdx`)

## Tests

- No automated test runner is configured in `package.json`.
- There is no single-test command today.
- If you add tests, also add scripts for `test` and `test:watch`
  and document a "single test" invocation.

## Code style and conventions

- Use TypeScript for all logic under `src/`.
- Keep components and hooks in `src/components` and `src/app`.
- Prefer functional components; use hooks only in client components.
- Add `'use client'` at the top of files that use hooks/state.
- Server components are the default in app router.
- Pages in `src/app/[lang]/...` are async and resolve `params`.

### Imports

- Prefer absolute imports with `@/` alias for `src/*`.
- Group imports: external packages, internal alias, relative files.
- Use `type` imports for types (`import type { ... }`).
- Keep import ordering consistent with the existing file.

### Formatting

- Prettier is configured with `prettier-plugin-tailwindcss`.
- Run Prettier on changed files before committing.
- Do not manually reorder Tailwind classes; plugin handles it.
- Match existing quote style in a file (many use single quotes).
- Keep JSX props on multiple lines when they are long.

### Types and data flow

- `tsconfig.json` is `strict`; avoid `any`.
- Use `unknown` and narrow types when data is not trusted.
- Prefer explicit return types for exported helpers.
- Avoid `as` casts unless you have no better option.
- Use `InferPageType` and Fumadocs helpers where appropriate.

### Naming

- Components: `PascalCase` (e.g. `PromoCard`).
- Functions/vars: `camelCase`.
- Files: follow existing folder naming (kebab or lower case).
- Constants: `UPPER_SNAKE_CASE` when truly constant.

### Error handling

- Route handlers should return `Response` and handle missing data.
- Use `notFound()` for missing docs pages.
- Wrap async UI actions in `try/finally` to restore UI state.
- Avoid swallowing errors silently; log or rethrow when needed.

### React/Next conventions

- Use `Metadata` generation via `generateMetadata`.
- Use `generateStaticParams` for docs pages.
- Prefer `next/link` and `next/image`.
- Use `revalidate = false` or ISR intentionally.

### Styling and UI

- Tailwind CSS is the default styling approach.
- Use existing `cn` helper and `class-variance-authority` for variants.
- Keep class strings readable; split long strings when needed.
- Maintain accessible markup (labels, aria attrs, button types).

### MDX content conventions

- Docs use frontmatter with `title`, `description`, `icon`.
- Do not add an H1 in the body; title comes from frontmatter.
- Keep component imports at the top of MDX files.
- Use relative links where possible; Fumadocs handles routing.

### I18n

- Languages are `zh` and `en`; default is `en`.
- Keep content parity between `content/docs/zh` and `content/docs/en`.
- Use `i18n` config in `src/lib/i18n.ts`.

### Search and content source

- Docs source comes from `src/lib/source.ts`.
- Search route uses `createFromSource` in `src/app/api/search/route.ts`.
- Fumadocs collections live in `.source`; do not edit generated files.

## Repo structure notes

- `src/app` holds Next.js routes, layouts, and pages.
- `src/components` contains UI and layout components.
- `content/docs` holds documentation in MDX.
- Global styles are in `src/app/[lang]/global.css` and Tailwind is wired
  through `postcss.config.mjs`.

## Linting rules

- ESLint config extends Next core-web-vitals.
- Ignored paths: `.next`, `.open-next`, `.wrangler`, `out`, `build`, `.source`,
  `next-env.d.ts`.
- Fix lint issues before requesting review.

## Dependency notes

- The workspace package manager is pnpm (`pnpm-lock.yaml` is at the repository
  root).
- Use `pnpm` for installs unless maintainer requests npm/yarn.
- React 19 + Next 16; follow app router patterns.
- Next and eslint-config-next stay on matching patched versions compatible with
  OpenNext. Preserve `src/proxy.ts` locale behavior; Node proxy support remains
  experimental in OpenNext, so a passing build is not runtime acceptance.
- Current prerendered content uses OpenNext's read-only static-assets cache.
  Do not add R2, revalidation queues, or tag caches without an actual need.
- `build:worker` includes cache assets in the deployable artifact. The adapter's
  required rclone peer is installed but its unused binary download is denied.
- Runtime previews are trusted-only; never deploy fork runtime code with
  production resources. `.open-next/` and `.wrangler/` are generated state.
- `pr-docs.yml` checks/packages relevant PRs and permits runtime deployment only
  for same-repository PRs. The local `build-docs` composite action owns docs
  checks, Worker build, packaging dry-run, and the hidden-file-inclusive
  `docs-worker` artifact for PRs, staging, and releases. Keep setup, deployment
  permissions, environments, and secrets in the workflows.
- `staging.yml` routes docs changes independently of the demo, including deleted
  files and multi-commit pushes. Shared package/lock/workspace changes select
  both services; root README/CONTRIBUTING changes select neither. Manual runs
  from `main` can select docs alone or both. Deployments queue per service without
  cancellation and check current `main` under the lock using the shared
  `.github/scripts/staging-paths.sh` rules. Later docs changes supersede older
  docs output; later demo-only changes do not discard outstanding docs output.
- PRs target `main`; relevant pushes deploy the named `Staging` Preview under
  Worker `redefine-docs`, using its generated Preview URL. Do not use a
  separate Wrangler environment or staging Worker.
  The top-level production custom-domain route has `previews_enabled: true`.
  After an initial Worker deployment and domain attachment, native Preview hosts
  are `staging.redefine-docs.ohevan.com` and `pr-N.redefine-docs.ohevan.com`.
  Authorize migration bootstrap and domain attachment separately; normal
  production updates follow stable release tags.
  Existing `workers.dev` Preview URLs remain usable.
- `docs-production` deploys the latest successfully published stable `vX.Y.Z`
  tag after npm, Aliyun, and GitHub Release publication complete. It retains
  Worker `redefine-docs` and `redefine-docs.ohevan.com`. The latest completed
  stable GitHub Release check prevents an older run from rolling docs back.
- Same-repository PRs may deploy named `pr-N` Previews under `redefine-docs`;
  these remain separate from the named `Staging` Preview. GitHub rules are
  Tag `v*` for `docs-production`, Branch `main` for `docs-staging`, and Branch
  `refs/pull/*/merge` for `docs-pr-preview`. Credentials stay once in repository
  Actions secrets; environments control restrictions and approvals.
  All docs deployments export `CF_DOCS_TOKEN` as `CLOUDFLARE_API_TOKEN`.
  Keep the shared `CLOUDFLARE_ACCOUNT_ID`, with no broad-token fallback.
  Name the token `github-redefine-docs`, with Workers Editor scoped to the
  existing `redefine-docs` Worker. Bootstrap Workers and configure domains
  separately with appropriate privileges.
- Keep `ASSETS` at the top level; Previews upload their own static/cache assets.
  The read-only cache needs no self-reference service binding or revalidation
  queue. Do not add a Preview service binding that calls deployed production.
  Keep production routes outside `previews`.

## Content generation

- `fumadocs-mdx` runs on `postinstall` and in `typecheck`.
- Generated MDX output is used by the app; keep content valid.

## Agent rules

- The repository-level docs-focused OpenCode subagent is `redefine-docs` at
  `../.opencode/agents/redefine-docs.md`, using `openai/gpt-6.1-sol#high`.
- Use it for documentation tasks that require bilingual parity or coordinated locale updates.
- If new rules are added, update this file and the OpenCode agent accordingly.

## How to add new docs

- Add MDX under `content/docs/{zh,en}/...`.
- Ensure frontmatter includes `title`, `description`, `icon` when needed.
- Keep images remote-friendly or use `next/image` with allowed domains.
- Add new nav entries via Fumadocs metadata files if used.

## How to add new UI components

- Place shared UI in `src/components/ui`.
- Use existing patterns for Radix wrappers in `src/components/ui`.
- Export types for props when components are reused.
- Keep component APIs small and predictable.

## Testing and verification checklist

- Run `pnpm check` for code changes.
- Do not start a server/browser for validation unless explicitly requested.
  Workers build/dry-run checks do not establish runtime route acceptance.
- For MDX changes, verify both `zh` and `en` versions.
- From the repository root, use `pnpm --dir docs check` and
  `pnpm --dir docs dev`.

## Change hygiene

- Avoid editing generated `.source` or `.next` outputs.
- Keep diffs focused; do not reformat unrelated files.
- Prefer small, reviewable changes.

## Quick links

- Docs site: https://redefine-docs.ohevan.com
- Theme repository: https://github.com/evannotfound/hexo-theme-redefine

## Notes for agents

- Ask if you need a new dependency or script.
- Clarify expected tests if none exist.
- Keep responses concise and actionable.
