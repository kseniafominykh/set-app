-- Review only. Do not apply automatically or expose an admin endpoint.
BEGIN;
CREATE TABLE set_app.admin_grants (
 account_id uuid PRIMARY KEY REFERENCES set_app.accounts ON DELETE CASCADE,
 granted_at timestamptz NOT NULL DEFAULT now(),
 revoked_at timestamptz
);
CREATE TABLE set_app.admin_audit (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 actor_id uuid REFERENCES set_app.accounts ON DELETE SET NULL,
 action text NOT NULL CHECK(action IN ('aggregate_metrics_read','admin_access_denied')),
 occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_audit_time ON set_app.admin_audit(occurred_at);
REVOKE ALL ON set_app.admin_grants,set_app.admin_audit FROM PUBLIC;
COMMIT;
-- Enrollment must be through a separately authorized operator procedure.
-- Runtime admin grants should be read-only for the application DB role.
-- Require strong administrator authentication, restricted session lifetime,
-- review of audit retention, and integration tests before exposure.
