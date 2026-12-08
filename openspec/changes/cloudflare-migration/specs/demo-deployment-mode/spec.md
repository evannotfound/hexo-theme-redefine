## MODIFIED Requirements

### Requirement: Preview and production deployment boundaries remain usable

Deployment workflows MUST preserve the production demo domain `redefine.ohevan.com`, branch-preview domain `redefine-preview.ohevan.com`, and unprivileged PR artifact build/privileged deploy boundary while replacing Vercel credentials/tooling and `vercel.app` aliases with Cloudflare Workers Static Assets deployments and Cloudflare Preview URLs. Existing developer-mode, CDN-mode, and canonical local build requirements MUST remain unchanged.

#### Scenario: Preview is deployed

- **WHEN** an authorized preview generation succeeds
- **THEN** trusted Cloudflare deployment tooling publishes the generated static output
- **AND** the branch preview remains available at `redefine-preview.ohevan.com` while PR comments use the actual Cloudflare Preview/deployment URL
- **AND** fork artifacts do not supply executable deployment code or credentials

#### Scenario: Production is deployed

- **WHEN** an approved production generation succeeds
- **THEN** the Cloudflare deployment job can publish the generated output to `redefine.ohevan.com`
- **AND** no Vercel deployment credentials or action are required
