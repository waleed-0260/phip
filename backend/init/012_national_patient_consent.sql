BEGIN;

CREATE TABLE IF NOT EXISTS national_patient_consent_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id UUID NOT NULL REFERENCES patients(id),
  hospital_id INTEGER NOT NULL REFERENCES hospitals(id),
  staff_id INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('granted', 'restricted', 'withdrawn')),
  policy_version TEXT NOT NULL CHECK (length(btrim(policy_version)) > 0),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY (staff_id, hospital_id) REFERENCES hospital_users(id, hospital_id)
);

CREATE INDEX IF NOT EXISTS idx_national_patient_consent_latest
  ON national_patient_consent_events (patient_id, id DESC)
  INCLUDE (status);

DROP TRIGGER IF EXISTS trg_phip_hospital_invitation ON hospitals;

COMMIT;
