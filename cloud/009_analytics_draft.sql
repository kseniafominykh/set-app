-- Draft only; outside migrations directory until privacy and retention review.
BEGIN;
CREATE TABLE set_app.product_events (
 event_id uuid PRIMARY KEY,
 account_id uuid NOT NULL REFERENCES set_app.accounts ON DELETE CASCADE,
 event_name text NOT NULL CHECK(event_name IN ('account_registered','project_created','invitation_created','invitation_accepted','active_day')),
 occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX product_events_cohort ON set_app.product_events(event_name,occurred_at,account_id);
CREATE UNIQUE INDEX product_events_active_day ON set_app.product_events(account_id,((occurred_at AT TIME ZONE 'UTC')::date)) WHERE event_name='active_day';
CREATE UNIQUE INDEX product_events_registration ON set_app.product_events(account_id) WHERE event_name='account_registered';
REVOKE ALL ON set_app.product_events FROM PUBLIC;
COMMIT;
