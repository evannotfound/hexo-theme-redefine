## ADDED Requirements

### Requirement: Update checks use installable npm latest

The theme MUST query npm's `latest` tag directly in one request with a short absolute deadline covering the response body, validate the external version with semver, and compare it semantically with the installed package version. It MUST notify only for a newer version, not choose the highest version or query GitHub for updates. It MUST NOT use retries, fallback sources, or a cache. Failure MUST remain informational and MUST NOT stop generation or suppress CDN checks.

#### Scenario: A newer installable version exists
- **WHEN** installed version is `2.9.0` and npm latest is `2.10.0`
- **THEN** the theme reports an available update
- **AND** prerelease precedence follows semantic-version rules

#### Scenario: npm is unavailable or invalid
- **WHEN** the request times out, fails, returns a non-success status, or contains invalid JSON or version data
- **THEN** generation continues without an update claim
- **AND** configured CDN checks still run without retrying npm

### Requirement: CDN checks probe configured installed-version entries only

When CDN is enabled, the theme MUST directly HEAD only the configured provider's `js/build/main.js` and `css/build/theme.css` for the installed version, using the same URL resolution as rendering, including custom URLs. These are production-entry checks even when developer mode is enabled. With CDN disabled, no CDN request MUST occur. The theme MUST NOT check other providers, older candidates, or npm latest assets, and MUST NOT switch providers.

#### Scenario: A provider is configured
- **WHEN** CDN is enabled for a built-in or custom provider
- **THEN** only that provider's installed-version JS/CSS entry URLs are probed
- **AND** custom URL substitution matches page rendering

#### Scenario: CDN is disabled
- **WHEN** CDN is disabled
- **THEN** no CDN probe occurs

### Requirement: CDN outcomes are bounded and informational

Each probe MUST have a short absolute deadline and no retry or fallback. Success responses MUST report that entry as available from the build machine; HTTP 404/410 MUST report missing; timeout, network failure, redirects, and other errors MUST report unknown. Results MUST NOT stop generation or claim all assets or global CDN reachability.

#### Scenario: An entry is missing or uncertain
- **WHEN** an entry returns 404/410 or a request cannot establish availability
- **THEN** the log distinguishes missing from unknown
- **AND** generation continues without changing CDN configuration

### Requirement: Deprecation does not retire the live API implicitly

The newly imported API Worker, workflow, KV/Cron configuration, workspace entry, and API-only dependencies MUST be removed. An aligned Chinese/English notice in the existing migration guide MUST explain direct checks, old published clients still calling the old endpoint, and updating before eventual retirement. The live API, VPS, and sibling repository MUST remain untouched pending the replacement release and a separately chosen retirement date; no deadline or compatibility proxy MUST be invented.

#### Scenario: The replacement ships
- **WHEN** the new theme is prepared for release
- **THEN** it has no custom version API dependency
- **AND** existing API shutdown remains a separately approved operator action
