BEGIN;
CREATE TABLE set_app.reminder_preferences (
 account_id uuid PRIMARY KEY REFERENCES set_app.accounts ON DELETE CASCADE,
 day_before boolean NOT NULL DEFAULT true,
 two_hours_before boolean NOT NULL DEFAULT true,
 personal_tasks boolean NOT NULL DEFAULT true
);
CREATE TABLE set_app.reminders (
 account_id uuid NOT NULL REFERENCES set_app.accounts ON DELETE CASCADE,
 source_kind text NOT NULL CHECK(source_kind IN ('project','personal_schedule')),
 source_id uuid NOT NULL,
 offset_minutes integer NOT NULL CHECK(offset_minutes IN (1440,120)),
 source_revision bigint NOT NULL CHECK(source_revision>0),
 due_at timestamptz NOT NULL,
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','cancelled','delivered')),
 PRIMARY KEY(account_id,source_kind,source_id,offset_minutes,source_revision)
);
CREATE INDEX reminders_due ON set_app.reminders(due_at) WHERE state='pending';
REVOKE ALL ON set_app.reminders,set_app.reminder_preferences FROM PUBLIC;
COMMIT;
