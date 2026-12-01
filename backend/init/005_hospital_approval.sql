-- Hospital approval workflow.
-- `status` is added without a default first so the backfill below only touches
-- rows that predate approval status. Re-running this file is safe: existing
-- statuses are never overwritten.

ALTER TABLE hospitals ADD COLUMN IF NOT EXISTS status VARCHAR(20);
ALTER TABLE hospitals ADD COLUMN IF NOT EXISTS rejection_reason TEXT;
ALTER TABLE hospitals ADD COLUMN IF NOT EXISTS reviewed_by INTEGER;
ALTER TABLE hospitals ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;

-- Existing hospitals are approved so nobody is locked out after the upgrade.
UPDATE hospitals SET status = 'approved' WHERE status IS NULL;

ALTER TABLE hospitals ALTER COLUMN status SET DEFAULT 'pending';
ALTER TABLE hospitals ALTER COLUMN status SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_hospitals_status') THEN
    ALTER TABLE hospitals
      ADD CONSTRAINT chk_hospitals_status
      CHECK (status IN ('pending', 'approved', 'rejected'));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_hospitals_reviewed_by') THEN
    ALTER TABLE hospitals
      ADD CONSTRAINT fk_hospitals_reviewed_by
      FOREIGN KEY (reviewed_by) REFERENCES hospital_users(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_hospitals_status ON hospitals (status);
