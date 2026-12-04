# SET product analytics — proposed contract

No collection is enabled. No third-party SDK is required for the initial beta.
Count only allowlisted events generated after successful server operations.
Never collect project names, email addresses, contact details, amounts, notes, images,
invitation tokens, passwords or request bodies in analytics.

| Event | Trigger |
|---|---|
| account_registered | First successful verified account creation |
| project_created | First successful project insertion |
| invitation_created | Successful invitation creation |
| invitation_accepted | Successful first acceptance |
| active_day | At least one meaningful authenticated action per account per UTC day |

Use an internal account key, event UUID, server timestamp and event name only.
Deduplicate transactional events using a stable operation identifier.
Proposed raw-event retention: 90 days; confirm legal basis and policy before launch.
Account deletion must remove account-linked analytics.

Founder metrics:
- Registrations: distinct verified accounts created in the period.
- Activation: share of registration cohorts creating or joining a project within 7 days.
- WAU: distinct accounts with meaningful activity during the trailing 7 UTC days.
- D7: share of eligible registration cohorts active on UTC day 7 after registration.
- Invite acceptance: accepted invitations divided by created invitations from the same mature cohort.
- Paid conversion and MRR: unavailable until verified billing data exists.

Dashboard must be aggregate-only, separately authorized, never public.
Do not infer founder privileges from an email supplied by the browser.
Decide administrator enrollment, audit logging, retention and privacy notice before enabling.
