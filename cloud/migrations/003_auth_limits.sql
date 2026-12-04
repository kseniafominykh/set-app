BEGIN;
CREATE TABLE set_app.auth_limits (
 bucket bytea NOT NULL CHECK(octet_length(bucket)=32),
 window_start timestamptz NOT NULL,
 hits integer NOT NULL CHECK(hits>0),
 PRIMARY KEY(bucket,window_start)
);
CREATE INDEX auth_limits_expiry ON set_app.auth_limits(window_start);
REVOKE ALL ON set_app.auth_limits FROM PUBLIC;
COMMIT;
