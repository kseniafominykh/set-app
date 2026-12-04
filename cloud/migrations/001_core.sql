BEGIN;
CREATE SCHEMA set_app;
REVOKE ALL ON SCHEMA set_app FROM PUBLIC;
CREATE TABLE set_app.accounts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 email text NOT NULL UNIQUE CHECK (email = lower(btrim(email)) AND length(email) BETWEEN 3 AND 254),
 password_hash text NOT NULL,
 email_verified_at timestamptz,
 language text NOT NULL DEFAULT 'ru' CHECK(language IN ('ru','en')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE set_app.profiles (
 account_id uuid PRIMARY KEY REFERENCES set_app.accounts ON DELETE CASCADE,
 data jsonb NOT NULL DEFAULT '{}' CHECK(jsonb_typeof(data)='object'),
 revision bigint NOT NULL DEFAULT 1 CHECK(revision>0)
);
CREATE TABLE set_app.sessions (
 token_hash bytea PRIMARY KEY CHECK(octet_length(token_hash)=32),
 account_id uuid NOT NULL REFERENCES set_app.accounts ON DELETE CASCADE,
 expires_at timestamptz NOT NULL, revoked_at timestamptz
);
CREATE INDEX sessions_account ON set_app.sessions(account_id);
CREATE TABLE set_app.projects (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL REFERENCES set_app.accounts ON DELETE RESTRICT,
 legacy_id text,
 kind text NOT NULL CHECK(kind IN ('brand','personal','creative','custom')),
 currency text NOT NULL CHECK(currency ~ '^[A-Z]{3}$'),
 shared_data jsonb NOT NULL DEFAULT '{}' CHECK(jsonb_typeof(shared_data)='object'),
 organizer_data jsonb NOT NULL DEFAULT '{}' CHECK(jsonb_typeof(organizer_data)='object'),
 revision bigint NOT NULL DEFAULT 1 CHECK(revision>0),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(owner_id,legacy_id)
);
CREATE TABLE set_app.members (
 project_id uuid NOT NULL REFERENCES set_app.projects ON DELETE CASCADE,
 account_id uuid NOT NULL REFERENCES set_app.accounts ON DELETE CASCADE,
 access_role text NOT NULL CHECK(access_role IN ('participant','editor')),
 crew_role text,
 PRIMARY KEY(project_id,account_id)
);
CREATE INDEX members_account ON set_app.members(account_id);
CREATE TABLE set_app.invitations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 project_id uuid NOT NULL REFERENCES set_app.projects ON DELETE CASCADE,
 token_hash bytea NOT NULL UNIQUE CHECK(octet_length(token_hash)=32),
 intended_email text NOT NULL,
 expires_at timestamptz NOT NULL,
 revoked_at timestamptz, accepted_at timestamptz
);
CREATE TABLE set_app.personal_projects (
 account_id uuid NOT NULL REFERENCES set_app.accounts ON DELETE CASCADE,
 project_id uuid NOT NULL REFERENCES set_app.projects ON DELETE CASCADE,
 data jsonb NOT NULL DEFAULT '{}' CHECK(jsonb_typeof(data)='object'),
 revision bigint NOT NULL DEFAULT 1 CHECK(revision>0),
 PRIMARY KEY(account_id,project_id)
);
CREATE TABLE set_app.contacts (
 account_id uuid NOT NULL REFERENCES set_app.accounts ON DELETE CASCADE,
 legacy_id text NOT NULL,
 data jsonb NOT NULL CHECK(jsonb_typeof(data)='object'),
 PRIMARY KEY(account_id,legacy_id)
);
REVOKE ALL ON ALL TABLES IN SCHEMA set_app FROM PUBLIC;
COMMIT;
