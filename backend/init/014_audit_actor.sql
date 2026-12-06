BEGIN;

ALTER TABLE hospital_audit_logs
  ADD COLUMN IF NOT EXISTS actor_staff_id INTEGER,
  ADD COLUMN IF NOT EXISTS actor_name TEXT,
  ADD COLUMN IF NOT EXISTS actor_role TEXT;

CREATE INDEX IF NOT EXISTS idx_hospital_audit_staff_activity
  ON hospital_audit_logs (hospital_id, actor_staff_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_hospital_audit_recent_activity
  ON hospital_audit_logs (created_at DESC, id DESC);

COMMIT;
