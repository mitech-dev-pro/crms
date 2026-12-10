-- Database accounts for production: least privilege, and an audit trail nobody can rewrite.
--
-- Two MySQL users:
--   changehub_migrate  runs `npm run db:deploy` (migrations) and `db:bootstrap`. Owns the schema.
--   changehub_app      what the running API uses (DATABASE_URL in backend/.env).
--
-- changehub_app can read and write the data it needs, but:
--   * it can't create, alter or drop tables;
--   * on AuditLog it can only INSERT and SELECT: no UPDATE, no DELETE. Even if the app (or
--     someone holding its password) is compromised, past audit entries can't be changed or erased.
--
-- Run as a MySQL administrator, after the first `db:deploy` (the tables must exist).
-- Replace the passwords, keep them in a password manager, and put the app's in DATABASE_URL.
-- Run it again after any migration that adds a table, adding a GRANT line for the new table.

CREATE USER IF NOT EXISTS 'changehub_migrate'@'%' IDENTIFIED BY 'CHANGE-ME-long-random-migrate-password';
CREATE USER IF NOT EXISTS 'changehub_app'@'%'     IDENTIFIED BY 'CHANGE-ME-long-random-app-password';
-- Tighten '%' to the API server's address if you can, e.g. 'changehub_app'@'10.0.0.12'.

-- Migrations: full control of this one database, nothing else.
GRANT ALL PRIVILEGES ON changehub.* TO 'changehub_migrate'@'%';

-- The app: data access table by table (no database-wide grant, so AuditLog can be stricter).
GRANT SELECT, INSERT, UPDATE, DELETE ON changehub.`User`                     TO 'changehub_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON changehub.`Department`               TO 'changehub_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON changehub.`ChangeType`               TO 'changehub_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON changehub.`WorkflowStage`            TO 'changehub_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON changehub.`FreezeWindow`             TO 'changehub_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON changehub.`Change`                   TO 'changehub_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON changehub.`ApprovalStep`             TO 'changehub_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON changehub.`ChecklistTask`            TO 'changehub_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON changehub.`Attachment`               TO 'changehub_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON changehub.`PostImplementationReview` TO 'changehub_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON changehub.`PasswordResetToken`       TO 'changehub_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON changehub.`Delegation`               TO 'changehub_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON changehub.`Comment`                  TO 'changehub_app'@'%';

-- The audit trail: append and read only.
GRANT SELECT, INSERT ON changehub.`AuditLog` TO 'changehub_app'@'%';

-- The readiness check (/api/health/ready) runs SELECT 1, which needs no table access.

FLUSH PRIVILEGES;

-- Note: users are never deleted by the app (they are disabled), which matters here: deleting a
-- user would try to UPDATE their audit rows (userId set to NULL) and be refused. That's intended.
--
-- Check it worked (as changehub_app):
--   UPDATE AuditLog SET action = 'x' LIMIT 1;   -- ERROR 1142: UPDATE command denied
--   DELETE FROM AuditLog LIMIT 1;               -- ERROR 1142: DELETE command denied
