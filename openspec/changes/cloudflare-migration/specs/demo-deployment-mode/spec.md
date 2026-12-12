## MODIFIED Requirements

### Requirement: Preview and production deployment boundaries remain usable

Deployment workflows MUST preserve the production demo domain `redefine.ohevan.com` and unprivileged PR artifact build/privileged deploy boundary while replacing Vercel credentials/tooling and `vercel.app` aliases with Cloudflare Workers Static Assets deployments and Cloudflare Preview URLs. Staging and PR Previews MUST use native generated URLs under Worker `redefine-demo`. Both demos MUST serve locally built assets from the same checkout, with developer mode and CDN disabled and no configuration rewrites.

#### Scenario: Preview is deployed

- **WHEN** a `main` push or a PR targeting `main` generates the demo successfully
- **THEN** trusted Cloudflare deployment tooling publishes the generated static output
- **AND** `main` updates the named `Staging` Preview and each PR updates its named `pr-N` Preview, exposing the actual Cloudflare Preview URL
- **AND** fork artifacts do not supply executable deployment code or credentials

#### Scenario: Production is deployed

- **WHEN** the latest stable `vX.Y.Z` tag matches the package version and npm, Aliyun, and GitHub Release publication succeed
- **THEN** the Cloudflare deployment job can publish the generated output to `redefine.ohevan.com`
- **AND** no Vercel deployment credentials or action are required

#### Scenario: An older release is rerun

- **WHEN** a newer stable version has already completed GitHub Release publication
- **THEN** the older run MUST NOT move the stable demo backwards
- **AND** npm latest independently prevents older npm publication
- **AND** rerunning only failed deployment jobs MUST NOT repeat successful publication jobs
