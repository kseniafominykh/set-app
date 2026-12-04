-- Review only. Do not apply until legacy mapping and authorization integration are tested.
BEGIN;
ALTER TABLE set_app.members ADD COLUMN permission_preset text NOT NULL DEFAULT 'participant' CHECK(permission_preset IN ('coorganizer','participant','observer'));
CREATE TABLE set_app.member_section_permissions (
 project_id uuid NOT NULL,
 account_id uuid NOT NULL,
 section text NOT NULL CHECK(section IN ('details','schedule','team','concept','looks','budget','tasks','postproduction','materials')),
 access_level text NOT NULL CHECK(access_level IN ('hidden','view','edit')),
 PRIMARY KEY(project_id,account_id,section),
 FOREIGN KEY(project_id,account_id) REFERENCES set_app.members(project_id,account_id) ON DELETE CASCADE
);
CREATE TABLE set_app.project_sections (
 project_id uuid NOT NULL REFERENCES set_app.projects ON DELETE CASCADE,
 section text NOT NULL CHECK(section IN ('details','schedule','team','concept','looks','budget','tasks','postproduction','materials')),
 data jsonb NOT NULL DEFAULT '{}' CHECK(jsonb_typeof(data)='object'),
 revision bigint NOT NULL DEFAULT 1 CHECK(revision>0),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(project_id,section)
);
REVOKE ALL ON set_app.member_section_permissions,set_app.project_sections FROM PUBLIC;
COMMIT;
-- Legacy access_role='editor' must not automatically grant new permissions.
-- Membership remains authoritative in members; team section cannot change grants.
-- Private notes/finances stay in separate account-owned tables.
-- Before migration: define field-level schemas, map legacy data, implement atomic
-- authorization and write transactions, retire old write routes and test revocation.
