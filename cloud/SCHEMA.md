# SET Cloud schema — draft
Source: main app.js v0.15.39 beta, fresh(), newShoot(), shareSnapshot(), importShared(), migrate().
001_core.sql is a draft, not executed automatically.
## Mapping
- profile and contacts: account-private JSON, never returned as a whole to other accounts.
- projects.shared_data: explicit allowlist from shareSnapshot; validate nested fields including free text. Shared visibility is not implied by membership alone until policy implemented.
- projects.organizer_data: budget, rights, delivery, retouch, notes, private crew terms; owner-only initially.
- personal_projects: my fee/pay/barter/shifts/paid/check/note and personal participant state. No organizer access by default.
- guest snapshots: preserve locally pending verified invitation or explicit import; never use legacy shareId or member ID as credentials.
- IndexedDB set-media: not covered by this migration; private object storage and authorization required.
- Existing device subscription state is not trusted as server entitlement.
## Before execution
Use disposable test database, verify SQL, rollback and deletion semantics; configure verified TLS and distinct migration/runtime roles with least privileges. Current gen_user startup check is not sufficient. No runtime API or access policies are implemented yet. Do not expose tables directly. No real user data.
## API next
Verified email, password hashing (Argon2id or scrypt), random session token with stored hash, expiration/revocation, rate limits; authorization per request; explicit field validation and role-specific projections; transaction-based invitation redemption and revision checks. Tests for cross-account access and concurrent updates. Account deletion must handle owned projects and retained records explicitly.
## Analytics
Separate consent-aware event schema to follow; allowlisted semantic events, no raw input, contacts, free text, payment amounts, URLs or media. Retention and deletion policy required.
