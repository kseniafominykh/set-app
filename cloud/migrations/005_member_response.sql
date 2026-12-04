BEGIN;
ALTER TABLE set_app.members ADD COLUMN response text NOT NULL DEFAULT 'pending' CHECK(response IN ('pending','confirmed','declined'));
ALTER TABLE set_app.members ADD COLUMN response_at timestamptz;
COMMIT;
