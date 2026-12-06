-- Permanent revocation marker for historical prescription-sharing compatibility.
-- A re-request stays blocked until the hospital pair is explicitly approved again.
ALTER TABLE hospital_connections
  ADD COLUMN IF NOT EXISTS ever_revoked BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE hospital_connections SET ever_revoked=TRUE WHERE status='revoked' AND ever_revoked=FALSE;
