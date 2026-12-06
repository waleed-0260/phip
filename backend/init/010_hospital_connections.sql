-- PHIP hospital-level interoperability, scoped to approved bilateral pairs.
-- Additive migration; no patient rows are copied or modified.
CREATE TABLE IF NOT EXISTS hospital_connections (
  id BIGSERIAL PRIMARY KEY,
  requesting_hospital_id INTEGER NOT NULL REFERENCES hospitals(id),
  receiving_hospital_id INTEGER NOT NULL REFERENCES hospitals(id),
  low_hospital_id INTEGER GENERATED ALWAYS AS (LEAST(requesting_hospital_id, receiving_hospital_id)) STORED,
  high_hospital_id INTEGER GENERATED ALWAYS AS (GREATEST(requesting_hospital_id, receiving_hospital_id)) STORED,
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','approved','rejected','revoked')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  responded_at TIMESTAMPTZ,
  responded_by INTEGER REFERENCES hospital_users(id) ON DELETE SET NULL,
  response_note TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (requesting_hospital_id <> receiving_hospital_id),
  UNIQUE (low_hospital_id, high_hospital_id)
);
CREATE INDEX IF NOT EXISTS idx_hospital_connections_inbox ON hospital_connections (receiving_hospital_id,status,requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_hospital_connections_outbox ON hospital_connections (requesting_hospital_id,status,requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_hospital_connections_pair ON hospital_connections (low_hospital_id,high_hospital_id,status);

-- A newly approved hospital invites each previously approved real hospital.
-- Platform administration is not a hospital care provider.
CREATE OR REPLACE FUNCTION phip_invite_approved_hospital() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE eligible BOOLEAN;
BEGIN
  IF TG_OP = 'INSERT' THEN
    eligible := NEW.status = 'approved';
  ELSE
    eligible := NEW.status = 'approved' AND OLD.status IS DISTINCT FROM 'approved';
  END IF;
  IF eligible AND NEW.license_number <> 'PHIP-ADMIN-001' THEN
    INSERT INTO hospital_connections (requesting_hospital_id, receiving_hospital_id)
    SELECT NEW.id, h.id FROM hospitals h
    WHERE h.id <> NEW.id AND h.status = 'approved'
      AND h.license_number <> 'PHIP-ADMIN-001'
    ON CONFLICT (low_hospital_id, high_hospital_id) DO UPDATE
      SET status = 'pending', requested_at = NOW(), responded_at = NULL,
          responded_by = NULL, response_note = NULL, updated_at = NOW(),
          requesting_hospital_id = EXCLUDED.requesting_hospital_id,
          receiving_hospital_id = EXCLUDED.receiving_hospital_id
    WHERE hospital_connections.status IN ('rejected', 'revoked');
  END IF;
  -- Rejecting an approved hospital terminates its access immediately.
  IF TG_OP = 'UPDATE' THEN
    IF OLD.status = 'approved' AND NEW.status <> 'approved' THEN
      UPDATE hospital_connections SET status='revoked', updated_at=NOW(), responded_at=NOW()
      WHERE (requesting_hospital_id=NEW.id OR receiving_hospital_id=NEW.id)
        AND status='approved';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_phip_hospital_invitation ON hospitals;
CREATE TRIGGER trg_phip_hospital_invitation
AFTER INSERT OR UPDATE OF status ON hospitals
FOR EACH ROW EXECUTE FUNCTION phip_invite_approved_hospital();

-- Existing approved hospitals get pending requests, never automatic authorization.
INSERT INTO hospital_connections (requesting_hospital_id, receiving_hospital_id)
SELECT newer.id, older.id
FROM hospitals older JOIN hospitals newer ON older.id < newer.id
WHERE older.status = 'approved' AND newer.status = 'approved'
  AND older.license_number <> 'PHIP-ADMIN-001'
  AND newer.license_number <> 'PHIP-ADMIN-001'
ON CONFLICT (low_hospital_id, high_hospital_id) DO NOTHING;

-- Immutable previous-state snapshots of every changed hospital record.
ALTER TABLE hospital_records ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;
CREATE TABLE IF NOT EXISTS hospital_record_versions (
  id BIGSERIAL PRIMARY KEY,
  record_id INTEGER NOT NULL,
  previous_version INTEGER NOT NULL,
  previous_record JSONB NOT NULL,
  modified_by_hospital_id INTEGER REFERENCES hospitals(id),
  modified_by_staff_id INTEGER REFERENCES hospital_users(id),
  modified_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_hospital_record_versions_history
ON hospital_record_versions (record_id, previous_version DESC);
CREATE OR REPLACE FUNCTION phip_snapshot_record_update() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW IS DISTINCT FROM OLD THEN
    INSERT INTO hospital_record_versions
      (record_id, previous_version, previous_record, modified_by_hospital_id, modified_by_staff_id)
    VALUES (
      OLD.id, OLD.version, to_jsonb(OLD),
      NULLIF(current_setting('phip.actor_hospital_id', TRUE), '')::INTEGER,
      NULLIF(current_setting('phip.actor_staff_id', TRUE), '')::INTEGER
    );
    NEW.version := OLD.version + 1;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_phip_record_version ON hospital_records;
CREATE TRIGGER trg_phip_record_version BEFORE UPDATE ON hospital_records
FOR EACH ROW EXECUTE FUNCTION phip_snapshot_record_update();
