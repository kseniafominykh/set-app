BEGIN;
CREATE TABLE set_app.financial_entries (
 account_id uuid NOT NULL REFERENCES set_app.accounts ON DELETE CASCADE,
 id uuid NOT NULL,
 project_id uuid REFERENCES set_app.projects ON DELETE SET NULL,
 label text NOT NULL CHECK(length(label) BETWEEN 1 AND 300),
 entry_date date NOT NULL,
 kind text NOT NULL CHECK(kind IN ('income','expense')),
 amount numeric(18,4) NOT NULL CHECK(amount>=0),
 currency text NOT NULL CHECK(currency ~ '^[A-Z]{3}$'),
 settled numeric(18,4) NOT NULL DEFAULT 0 CHECK(settled>=0 AND settled<=amount),
 revision bigint NOT NULL DEFAULT 1 CHECK(revision>0),
 deleted_at timestamptz,
 PRIMARY KEY(account_id,id)
);
CREATE INDEX financial_entries_date ON set_app.financial_entries(account_id,entry_date,id);
REVOKE ALL ON set_app.financial_entries FROM PUBLIC;
COMMIT;
