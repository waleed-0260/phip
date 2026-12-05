-- Explicit platform-admin identity.
-- A hospital administrator also has role = 'admin', so role alone must never grant
-- access to /api/admin/*. Only accounts marked here are platform administrators.
ALTER TABLE hospital_users
  ADD COLUMN IF NOT EXISTS is_platform_admin BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_hospital_users_platform_admin
  ON hospital_users (is_platform_admin)
  WHERE is_platform_admin = TRUE;
