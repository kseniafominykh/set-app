BEGIN;
ALTER TABLE set_app.accounts ALTER COLUMN password_hash DROP NOT NULL;
CREATE TABLE set_app.email_challenges (
 email text PRIMARY KEY CHECK(email=lower(btrim(email)) AND length(email) BETWEEN 3 AND 254),
 nonce uuid NOT NULL DEFAULT gen_random_uuid(),
 code_mac bytea NOT NULL CHECK(octet_length(code_mac)=32),
 language text NOT NULL CHECK(language IN ('ru','en')),
 issued_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL,
 attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),
 consumed_at timestamptz
);
CREATE INDEX email_challenges_expiry ON set_app.email_challenges(expires_at);
REVOKE ALL ON set_app.email_challenges FROM PUBLIC;
COMMIT;
