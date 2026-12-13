## ADDED Requirements

### Requirement: Services deploy independently on Workers

The monorepo MUST own independently deployable Hexo demo and Next.js/Fumadocs documentation on Cloudflare Workers, not Pages. GitHub Actions MUST remain the CI/deployment orchestrator. Production demo and docs MUST retain `redefine.ohevan.com` and `redefine-docs.ohevan.com` respectively, on Workers `redefine-demo` and `redefine-docs`. Both packages MUST pin Wrangler `4.170.0`. Production demo and docs MUST deploy from the latest completed stable release tag after npm, Aliyun, and GitHub Release publication complete; relevant `main` pushes MUST update named `Staging` Previews under those same Workers without publishing npm or updating production. PRs MUST use separate named `pr-N` Previews. Previews MUST use native URLs without a separate staging Worker or Wrangler environment. Existing top-level production custom-domain routes MUST enable `previews_enabled` while retaining production's default `enabled: true`, providing native custom Preview hosts after an initial Worker deployment and domain attachment; `workers.dev` Preview URLs MUST remain available. Domains and routes MUST NOT enter the `previews` block. All demo jobs MUST use repository secret `CF_DEMO_TOKEN`, and all docs jobs MUST use `CF_DOCS_TOKEN`, exported as `CLOUDFLARE_API_TOKEN` with the shared `CLOUDFLARE_ACCOUNT_ID` unchanged and no broad-token fallback. The standalone version API MUST NOT be migrated to Workers.

#### Scenario: A service is prepared for deployment
- **WHEN** a service's build succeeds
- **THEN** its deployable Worker/static asset output is independent of deploying the other services
- **AND** it does not require Vercel deployment tooling or credentials

#### Scenario: Retained domains are cut over
- **WHEN** approved domain migration completes
- **THEN** each production custom domain serves its corresponding service from Workers
- **AND** the existing live version API is left unchanged for old published clients pending separate retirement

#### Scenario: An older docs release is rerun
- **WHEN** a newer stable GitHub Release has completed
- **THEN** the older run MUST NOT replace production docs
- **AND** a newer npm-only publication MUST NOT block retrying deployment of the latest completed stable GitHub Release

### Requirement: Documentation retains its runtime behavior

Documentation MUST retain Next.js with Fumadocs and a server runtime packaged through compatible OpenNext, using compatible patched Next.js 16.4.x and matching `eslint-config-next`. It MUST preserve bilingual MDX, current locale routing/default `en`, legacy redirects, Markdown rewrites and endpoints, Mandarin search behavior, generated social images, and existing UI. It MUST NOT substitute a static-export rewrite or fixed-English redirects.

#### Scenario: A reader accesses localized documentation
- **WHEN** the reader follows an existing English or Chinese route or locale redirect
- **THEN** the Worker preserves the existing locale-selection and redirect behavior
- **AND** serves the corresponding MDX documentation

#### Scenario: A reader uses documentation integrations
- **WHEN** the reader searches Chinese text, requests a documented Markdown endpoint, or loads a generated social image
- **THEN** the corresponding runtime response remains available with the existing behavior

#### Scenario: Build compatibility is not runtime acceptance
- **WHEN** docs checks, OpenNext build, and deployment dry-run pass
- **THEN** the report identifies them as source/build evidence
- **AND** runtime route acceptance remains a separate explicitly approved activity

### Requirement: Previews respect code and binding trust

PR generation MUST run without deployment credentials. Privileged static demo deployment MUST use trusted tooling/configuration and only the generated static payload from the verified originating successful workflow/PR head. It MUST NOT execute PR-controlled scripts, install PR dependencies, or load PR deployment configuration. Cloudflare Preview URLs MUST replace Vercel aliases. Docs runtime previews MUST accept same-repository PRs only and use isolated non-production bindings/secrets. PR previews MUST remain separate from persistent staging.

#### Scenario: A fork contributes demo content
- **WHEN** its unprivileged build produces the selected static artifact
- **THEN** a separate privileged job can publish that static payload with trusted deployment settings
- **AND** no artifact-supplied executable code or configuration executes with deployment credentials

#### Scenario: A stale or unrelated artifact is offered
- **WHEN** an artifact does not match the authorized workflow, repository, PR, successful run, and current head
- **THEN** it does not replace that PR's preview

#### Scenario: A runtime preview is requested
- **WHEN** same-repository PR docs code is deployed for review
- **THEN** it has no production secrets or production data bindings
- **AND** any required storage or service bindings target isolated non-production resources

### Requirement: Cutover requires explicit operational approval

Implementation MUST report demo/docs account/resource identifiers, permissions, plan/limits, domain routing, existing dashboard integrations, and owned asset replacement as cutover prerequisites directly in conversation, along with cutover and rollback instructions; a dedicated published cutover guide is not required. Missing values MUST NOT be guessed. Proposal approval or code implementation alone MUST NOT trigger resource creation, deployment, DNS/secret changes, sibling-repository changes, or old-infrastructure retirement. Contributor guidance MUST describe the new service ownership, commands, and preview restrictions in both English and Chinese.

#### Scenario: Infrastructure details are unavailable
- **WHEN** code or rollout preparation lacks account IDs, resources, or permissions
- **THEN** the missing details are reported as deployment blockers
- **AND** no live setup is attempted without explicit approval

#### Scenario: The fixture Blob asset is unresolved
- **WHEN** a Vercel-hosted demo fixture asset lacks a confirmed replacement or approved removal
- **THEN** complete Vercel exit remains blocked
- **AND** unrelated third-party Vercel links are left intact

#### Scenario: Cutover needs rollback
- **WHEN** approved runtime acceptance or post-cutover observation fails
- **THEN** the operational instructions provided in conversation permit restoring the previous demo/docs deployment and domain routing
- **AND** old resources remain recoverable until retirement is explicitly approved
