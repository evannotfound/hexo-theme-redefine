## ADDED Requirements

### Requirement: Public version reads preserve published contracts

The Worker MUST provide `GET /api/info`, `/api/v2/info`, and `/api/v3/info` from `redefine-version.ohevan.com`. With an initialized snapshot, v1 MUST return `npmVersion`, `staticfileCDN`, and `bootCDN`; v2 MUST return `{ status: "success", data: { npmVersion, staticfileCDN, bootCDN, zstaticCDN, cdnjsCDN, npmMirrorCDN }, message: "Successfully fetched redefine version info." }`; v3 MUST return the unwrapped snapshot. Legacy CDN booleans MUST compare confirmed CDN versions to npm even when a CDN state is `unknown`. Missing snapshots on all three read routes MUST return HTTP 503 with `{ error: "Version snapshot is not initialized" }`.

#### Scenario: A published client reads v2
- **WHEN** a valid snapshot exists and the client requests `/api/v2/info`
- **THEN** it receives HTTP 200 with the exact v2 envelope and field names
- **AND** matching confirmed versions produce true even for an unknown check state

#### Scenario: A legacy client reads v1
- **WHEN** a valid snapshot exists and the client requests `/api/info`
- **THEN** it receives HTTP 200 with only the three v1 fields

#### Scenario: A current client reads v3
- **WHEN** a valid snapshot exists and the client requests `/api/v3/info`
- **THEN** it receives HTTP 200 with the raw persisted snapshot

#### Scenario: The snapshot has not been seeded
- **WHEN** any version read route is requested without a stored snapshot
- **THEN** it returns HTTP 503 with the initialization error rather than a success-shaped placeholder

### Requirement: Health reports snapshot freshness and availability

`GET /api/health` MUST return HTTP 200 with `{ ok: true, updatedAt }` for a readable snapshot with a valid timestamp no more than twenty minutes old. It MUST return HTTP 503 for a missing snapshot, invalid timestamp, age greater than twenty minutes, or storage failure. Health responses MUST NOT acquire an HTTP cache that masks aging or failures.

#### Scenario: Snapshot is fresh
- **WHEN** a readable snapshot's valid timestamp is at most twenty minutes old
- **THEN** health returns HTTP 200 and its `updatedAt`

#### Scenario: Snapshot is unavailable or unusable
- **WHEN** the snapshot is missing or its timestamp cannot be parsed
- **THEN** health returns HTTP 503 with `{ ok: false, error: "Version snapshot is not initialized" }`

#### Scenario: Snapshot has aged out
- **WHEN** the snapshot is more than twenty minutes old
- **THEN** health returns HTTP 503 with `{ ok: false, error: "Version snapshot is stale", updatedAt }`

#### Scenario: Storage read fails
- **WHEN** reading health's snapshot fails
- **THEN** health returns HTTP 503 with `{ ok: false, error: "Version snapshot is unavailable" }`

### Requirement: Scheduled events alone refresh snapshots

The Worker MUST refresh through a Cloudflare scheduled handler configured for `*/5 * * * *` in UTC, replacing VPS HTTP cron. It MUST NOT expose an HTTP refresh mutation route or require `CRON_SECRET`. It MUST retain the existing tracker's npm/five-provider discovery, candidate selection, retry/timeout behavior, confirmed-state preservation, and legacy conversion. It MUST read the previous snapshot and persist a completed replacement only after a successful refresh; a failed refresh MUST leave the stored snapshot and `updatedAt` unchanged and surface as a failed invocation.

#### Scenario: A scheduled refresh succeeds
- **WHEN** Cloudflare invokes the scheduled handler and snapshot construction succeeds
- **THEN** the completed snapshot is written once under `versionSnapshot:v3`
- **AND** all five CDN providers retain their existing tracking semantics

#### Scenario: One CDN check is uncertain
- **WHEN** the tracker cannot confirm a provider's newer version
- **THEN** its prior confirmed version and confirmation timestamp are retained according to the existing tracker
- **AND** uncertainty does not become a fabricated successful confirmation

#### Scenario: Refresh cannot complete
- **WHEN** npm metadata retrieval, snapshot construction, or required storage access fails
- **THEN** no replacement snapshot or fresh timestamp is published
- **AND** the scheduled invocation reports failure

#### Scenario: A caller attempts HTTP refresh
- **WHEN** a caller requests the old `/api/refresh` endpoint
- **THEN** it cannot trigger mutation through HTTP
- **AND** no bearer refresh secret is needed by the target service

### Requirement: KV migration preserves confirmed snapshot state

The target MUST store the existing JSON snapshot schema at `versionSnapshot:v3` in Workers KV, including npm version/check time, provider version/state/check time/confirmation time/source, and `updatedAt`. Cutover MUST seed the existing snapshot preserving confirmed state before public traffic changes. The target MUST NOT depend on old per-field Redis keys or Vercel KV. Eventual read propagation of sixty seconds or more MUST be documented as acceptable for five-minute polling, without a transactional consistency promise.

#### Scenario: Existing state is transferred
- **WHEN** the approved operator seeds the target namespace before cutover
- **THEN** confirmed CDN values and timestamps survive the migration unchanged
- **AND** existing-client reads can use the snapshot without old Redis-key fallback

#### Scenario: A location observes propagation delay
- **WHEN** KV still serves a previous snapshot after a completed write
- **THEN** the service serves that stored snapshot rather than claiming global immediate consistency
- **AND** health evaluates the timestamp actually read
