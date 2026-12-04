BEGIN;
ALTER TABLE set_app.contacts ADD COLUMN revision bigint NOT NULL DEFAULT 1 CHECK(revision>0);
ALTER TABLE set_app.contacts ADD COLUMN deleted_at timestamptz;
ALTER TABLE set_app.contacts ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
COMMIT;
