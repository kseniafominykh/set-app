# SET Cloud — implementation plan

Status: development only. Production main remains unchanged.

## Decisions
- Russia-first beta; Timeweb App Platform and managed PostgreSQL are candidates, not yet provisioned.
- One backend for web, iOS and optional Telegram assistant.
- YooKassa for web subscriptions. No Telegram Stars or digital checkout in Telegram.
- iOS paid access requires App Review compliance verification before launch.
- Preserve offline workflows and migrate local set.v1 and set-media only after explicit user action and backup.

## Delivery order
1. Deploy a minimal health endpoint, with no user data.
2. Select managed PostgreSQL, configure private network/TLS and backups.
3. Implement authentication with verified email, secure sessions, rate limits and account deletion.
4. Implement project membership authorization, revocable invitations, private finance records and media access. Test cross-account isolation.
5. Migrate local data with dry-run, explicit consent, idempotency, conflict handling and rollback.
6. Implement opt-in analytics using allowlisted event names and properties, not raw clicks/text/URLs, project content, contacts, images or financial amounts. Separate organizer and invited participant funnels. Session replay off by default; separate explicit consent and visible indication if later implemented.
7. Implement server-side subscription entitlements and verified YooKassa payment notifications with idempotency; test mode first. Confirm tax status and receipts.
8. Test iOS branch and App Review requirements.

## Release gates
No production deployment with user data until authentication, access tests, backup restore, privacy disclosures, Russian data location, and secret management are verified. No production secrets in repository. Never deploy this branch to the existing public beta domain.