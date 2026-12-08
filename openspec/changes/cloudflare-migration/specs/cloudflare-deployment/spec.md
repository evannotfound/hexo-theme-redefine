## ADDED Requirements

### Requirement: Services deploy independently on Workers

The monorepo MUST own independently deployable Hexo demo, Next.js/Fumadocs documentation, and native TypeScript version API services on Cloudflare Workers, not Pages. GitHub Actions MUST remain the CI/deployment orchestrator. Production demo, branch demo, docs, and API MUST retain `redefine.ohevan.com`, `redefine-preview.ohevan.com`, `redefine-docs.ohevan.com`, and `redefine-version.ohevan.com` respectively. npm and Aliyun theme publication MUST remain unaffected.

#### Scenario: A service is prepared for deployment
- **WHEN** a service's build succeeds
- **THEN** its deployable Worker/static asset output is independent of deploying the other services
- **AND** it does not require Vercel deployment tooling or credentials

#### Scenario: Retained domains are cut over
- **WHEN** approved domain migration completes
- **THEN** each existing custom domain serves its corresponding service from Workers
- **AND** existing published theme clients still use the version API's v2 URL without configuration changes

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

PR generation MUST run without deployment credentials. Privileged static demo deployment MUST use trusted tooling/configuration and only the generated static payload from the verified originating successful workflow/PR head. It MUST NOT execute PR-controlled scripts, install PR dependencies, or load PR deployment configuration. Cloudflare Preview URLs MUST replace Vercel aliases. Docs runtime previews MUST require trusted or explicitly approved code and isolated non-production bindings/secrets; the API MUST NOT automatically deploy public fork previews.

#### Scenario: A fork contributes demo content
- **WHEN** its unprivileged build produces the selected static artifact
- **THEN** a separate privileged job can publish that static payload with trusted deployment settings
- **AND** no artifact-supplied executable code or configuration executes with deployment credentials

#### Scenario: A stale or unrelated artifact is offered
- **WHEN** an artifact does not match the authorized workflow, repository, PR, successful run, and current head
- **THEN** it does not replace that PR's preview

#### Scenario: A runtime preview is requested
- **WHEN** trusted or explicitly approved docs code is deployed for review
- **THEN** it has no production secrets or production data bindings
- **AND** any required KV/R2 or service bindings target isolated non-production resources

### Requirement: Cutover requires explicit operational approval

Implementation MUST report account/resource identifiers, permissions, plan/limits, snapshot seeding, domain routing, existing dashboard integrations, and owned asset replacement as cutover prerequisites directly in conversation, along with cutover and rollback instructions; a dedicated published cutover guide is not required. Missing values MUST NOT be guessed. Proposal approval or code implementation alone MUST NOT trigger resource creation, deployment, DNS/secret changes, sibling-repository changes, or old-infrastructure retirement. Contributor guidance MUST describe the new service ownership, commands, and preview restrictions in both English and Chinese.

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
- **THEN** the operational instructions provided in conversation permit restoring the previous deployment/domain/scheduler without deleting snapshot state
- **AND** old resources remain recoverable until retirement is explicitly approved
