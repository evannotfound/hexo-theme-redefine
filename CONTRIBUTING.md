# Contributing to hexo-theme-redefine

Read the [README](README.md) for an overview and the
[developer guide](https://redefine-docs.ohevan.com/en/docs/developer) for
hands-on instructions.

## Getting Started

Use pnpm `11.20.0` and Node.js 24.x.

1. Fork the [repository](https://github.com/EvanNotFound/hexo-theme-redefine) on GitHub.
2. Clone your forked repository to your local machine.
3. Install the workspace dependencies from the repository root.

   ```sh
   pnpm install --frozen-lockfile
   ```

4. Make your changes in the package that owns them and test them locally.
5. Commit your changes and push them to your forked repository.
6. Create a pull request (PR) on GitHub to **`main`**.

## Repository Areas

- The root package is the published Hexo theme. Theme code lives in
  `source/`, `styles/`, `scripts/`, `layout/`, `languages/`, and `_config.yml`.
- `dev/site/` is a private Hexo demo-site workspace package. Its posts,
  pages, and fixtures are committed validation content.
- `docs/` is a private Next.js and Fumadocs workspace package. Its detailed
  contribution rules are in `docs/AGENTS.md`.

Use `pnpm dev` from the repository root to preview theme changes at
`http://127.0.0.1:4000`. This resets generated Hexo state, links the current
theme into the demo site, starts Hexo, and watches browser JavaScript and CSS.
Refresh the browser manually after JavaScript changes.

For docs work, start the local docs site from the repository root.

```sh
pnpm --dir docs dev
```

Documentation changes under `docs/content/docs/**` must update both `zh` and
`en` unless the task explicitly allows a single locale. Treat `zh` as the
canonical version and keep matching `meta.json` navigation files aligned.

## Checks and Pull Request Previews

Run `pnpm check` from the repository root for theme changes and
`pnpm --dir docs check` for docs changes. Run both when a change affects both
packages.

Find check results in the PR's **Checks** tab. Demo Preview URLs appear in a
PR comment and the deployment job summary. Docs Preview URLs appear in the job
summary. Fork PRs can receive static demo previews. Docs runtime previews are
limited to same-repository PRs.

For staging, deployment credentials, and release procedures, see the
[maintainer guide](MAINTAINERS.md).

## Guidelines

- Use [GitHub issues](https://github.com/EvanNotFound/hexo-theme-redefine/issues)
  to report bugs, suggest features, or ask questions.
- Follow the existing code style and update documentation when behavior changes.
- Keep generated assets under `source/js/build/` and `source/css/build/` out of
  ordinary PRs. CI rejects them.
- Explain the change, reference related issues, and describe your checks in the PR.

Use Conventional Commits, for example `fix: prevent footer text from overflowing on mobile`.

## Code of Conduct

Follow the [Contributor Covenant Code of Conduct](CODE_OF_CONDUCT.md).

## Contact

For contribution help, contact contact@ohevan.com.
