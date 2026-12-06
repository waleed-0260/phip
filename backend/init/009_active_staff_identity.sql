BEGIN;
ALTER TABLE hospital_users ADD COLUMN IF NOT EXISTS session_version INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS uq_hospital_users_active_email ON hospital_users (lower(email)) WHERE status = 'active';
DROP INDEX IF EXISTS uq_hospital_users_email;
COMMIT;
