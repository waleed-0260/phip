CREATE TABLE IF NOT EXISTS data_share_requests (
  id                     SERIAL PRIMARY KEY,
  batch_id               UUID,
  patient_id             UUID    NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  requesting_hospital_id INTEGER NOT NULL,
  owner_hospital_id      INTEGER NOT NULL,
  scope                  VARCHAR(30) NOT NULL DEFAULT 'prescriptions'
                         CHECK (scope IN ('prescriptions')),
  status                 VARCHAR(20) NOT NULL DEFAULT 'pending'
                         CHECK (status IN ('pending','approved','rejected','cancelled','revoked')),
  reason                 TEXT,
  requested_by           INTEGER,
  requested_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  responded_by           INTEGER,
  responded_at           TIMESTAMPTZ,
  response_note          TEXT,
  consent_note           TEXT,
  expires_at             TIMESTAMPTZ,
  CONSTRAINT chk_share_different_hospitals CHECK (requesting_hospital_id <> owner_hospital_id),
  CONSTRAINT chk_share_approved_has_expiry CHECK (status <> 'approved' OR expires_at IS NOT NULL),
  CONSTRAINT fk_share_requester_patient FOREIGN KEY (requesting_hospital_id, patient_id)
    REFERENCES hospital_patients (hospital_id, patient_id),
  CONSTRAINT fk_share_owner_patient FOREIGN KEY (owner_hospital_id, patient_id)
    REFERENCES hospital_patients (hospital_id, patient_id),
  CONSTRAINT fk_share_requested_by FOREIGN KEY (requested_by, requesting_hospital_id)
    REFERENCES hospital_users (id, hospital_id),
  CONSTRAINT fk_share_responded_by FOREIGN KEY (responded_by, owner_hospital_id)
    REFERENCES hospital_users (id, hospital_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_share_one_pending
  ON data_share_requests (patient_id, requesting_hospital_id, owner_hospital_id, scope)
  WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_share_batch ON data_share_requests (batch_id);
CREATE INDEX IF NOT EXISTS idx_share_owner_inbox
  ON data_share_requests (owner_hospital_id, status, requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_share_requester_outbox
  ON data_share_requests (requesting_hospital_id, status, requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_share_grant_lookup
  ON data_share_requests (patient_id, requesting_hospital_id, owner_hospital_id, scope)
  WHERE status = 'approved';
