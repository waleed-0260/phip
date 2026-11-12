CREATE TABLE IF NOT EXISTS hospital_records (
  id                 SERIAL PRIMARY KEY,
  hospital_id        INTEGER NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  patient_name       VARCHAR(255) NOT NULL,
  patient_identifier VARCHAR(120),
  record_type        VARCHAR(120) NOT NULL,
  description        TEXT,
  status             VARCHAR(50) NOT NULL DEFAULT 'active',
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  patient_id  UUID,                                                -- nullable: old rows stay valid
  details     JSONB NOT NULL DEFAULT '{}'::jsonb,                  -- flexible extras only (vitals, lab values)
  deleted_at  TIMESTAMPTZ,                                         -- soft delete
  CONSTRAINT fk_hospital_records_hospital_patient
    FOREIGN KEY (hospital_id, patient_id) REFERENCES hospital_patients (hospital_id, patient_id)
);

CREATE INDEX IF NOT EXISTS idx_hospital_records_hospital_id ON hospital_records (hospital_id);
CREATE INDEX IF NOT EXISTS idx_hospital_records_status ON hospital_records (hospital_id, status);

ALTER TABLE hospital_records
  ADD COLUMN IF NOT EXISTS patient_id UUID,
  ADD COLUMN IF NOT EXISTS details    JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_hospital_records_hospital_patient') THEN
    ALTER TABLE hospital_records
      ADD CONSTRAINT fk_hospital_records_hospital_patient
      FOREIGN KEY (hospital_id, patient_id) REFERENCES hospital_patients (hospital_id, patient_id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_hospital_records_patient ON hospital_records (patient_id, created_at DESC);

CREATE TABLE IF NOT EXISTS hospital_audit_logs (
  id          SERIAL PRIMARY KEY,
  hospital_id INTEGER NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  action      VARCHAR(120) NOT NULL,
  entity_type VARCHAR(120),
  entity_id   INTEGER,
  details     JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hospital_audit_logs_hospital_id ON hospital_audit_logs (hospital_id, created_at DESC);

CREATE TABLE IF NOT EXISTS prescriptions (
  id            SERIAL PRIMARY KEY,
  patient_id    UUID    NOT NULL,
  hospital_id   INTEGER NOT NULL,                              -- issuing hospital; its details come from JOIN, never copied
  record_id     INTEGER REFERENCES hospital_records(id),
  doctor_name   VARCHAR(255),
  diagnosis     TEXT,
  notes         TEXT,
  prescribed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at    TIMESTAMPTZ,
  CONSTRAINT fk_prescriptions_hospital_patient
    FOREIGN KEY (hospital_id, patient_id) REFERENCES hospital_patients (hospital_id, patient_id)
);

CREATE INDEX IF NOT EXISTS idx_prescriptions_patient  ON prescriptions (patient_id, prescribed_at DESC);
CREATE INDEX IF NOT EXISTS idx_prescriptions_hospital ON prescriptions (hospital_id);

CREATE TABLE IF NOT EXISTS prescription_items (
  id              SERIAL PRIMARY KEY,
  prescription_id INTEGER NOT NULL REFERENCES prescriptions(id) ON DELETE CASCADE,
  medicine_name   VARCHAR(255) NOT NULL,
  dosage          VARCHAR(100),
  frequency       VARCHAR(100),
  duration_days   INTEGER CHECK (duration_days IS NULL OR duration_days >= 0),
  instructions    TEXT
);

CREATE INDEX IF NOT EXISTS idx_prescription_items_prescription ON prescription_items (prescription_id);
CREATE INDEX IF NOT EXISTS idx_prescription_items_medicine ON prescription_items (lower(medicine_name));
