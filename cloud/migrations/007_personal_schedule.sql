BEGIN;
CREATE TABLE set_app.personal_schedule (
 account_id uuid NOT NULL REFERENCES set_app.accounts ON DELETE CASCADE,
 id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('casting','fitting','event','task')),
 title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 300),
 local_date date NOT NULL,
 starts_at timestamptz,
 ends_at timestamptz,
 timezone text NOT NULL,
 data jsonb NOT NULL DEFAULT '{}' CHECK(jsonb_typeof(data)='object'),
 revision bigint NOT NULL DEFAULT 1 CHECK(revision>0),
 deleted_at timestamptz,
 CHECK(ends_at IS NULL OR (starts_at IS NOT NULL AND ends_at>=starts_at)),
 PRIMARY KEY(account_id,id)
);
CREATE INDEX personal_schedule_date ON set_app.personal_schedule(account_id,local_date,id);
REVOKE ALL ON set_app.personal_schedule FROM PUBLIC;
COMMIT;
