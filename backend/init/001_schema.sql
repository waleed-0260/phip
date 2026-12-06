CREATE TABLE IF NOT EXISTS hospitals (
  id             SERIAL PRIMARY KEY,
  name           VARCHAR(255) NOT NULL,
  city           VARCHAR(120) NOT NULL,
  province       VARCHAR(120) NOT NULL,
  district       VARCHAR(120) NOT NULL,
  owner_name     VARCHAR(255) NOT NULL,
  license_number VARCHAR(120) NOT NULL UNIQUE,
  password_hash  TEXT NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hospitals_license_number ON hospitals (license_number);

-- ===== Global patient identity =====
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SEQUENCE IF NOT EXISTS phip_id_seq START 1;

-- One row = one real person in the whole platform
CREATE TABLE IF NOT EXISTS patients (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phip_id                VARCHAR(20) NOT NULL UNIQUE
                         DEFAULT ('PHIP-' || to_char(NOW(), 'YYYY') || '-' || lpad(nextval('phip_id_seq')::text, 6, '0')),
  national_id_type       VARCHAR(20) NOT NULL DEFAULT 'CNIC'
                         CHECK (national_id_type IN ('CNIC','B_FORM','PASSPORT')),
  national_id_hash       TEXT NOT NULL,                       -- HMAC computed by backend; plain ID is never stored
  full_name              VARCHAR(255) NOT NULL,
  father_or_guardian     VARCHAR(255),
  date_of_birth          DATE NOT NULL,
  gender                 VARCHAR(10) CHECK (gender IN ('male','female','other')),
  blood_group            VARCHAR(5),
  phone                  VARCHAR(20),
  city                   VARCHAR(120),
  created_by_hospital_id INTEGER NOT NULL REFERENCES hospitals(id),
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (national_id_type, national_id_hash)                 -- same person can never be created twice
);

CREATE INDEX IF NOT EXISTS idx_patients_name ON patients (lower(full_name));
CREATE INDEX IF NOT EXISTS idx_patients_created_by ON patients (created_by_hospital_id);

-- Relation: which hospital is linked to which patient
CREATE TABLE IF NOT EXISTS hospital_patients (
  id             SERIAL PRIMARY KEY,
  hospital_id    INTEGER NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  patient_id     UUID    NOT NULL REFERENCES patients(id)  ON DELETE CASCADE,
  local_mrn      VARCHAR(50),                                 -- hospital's own patient number
  relation_type  VARCHAR(20) NOT NULL DEFAULT 'treating'
                 CHECK (relation_type IN ('registered','treating','referred','emergency')),
  status         VARCHAR(20) NOT NULL DEFAULT 'active'
                 CHECK (status IN ('active','discharged','revoked')),
  first_visit_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_visit_at  TIMESTAMPTZ,
  UNIQUE (hospital_id, patient_id),                           -- target of the composite FKs in 002
  UNIQUE (hospital_id, local_mrn)
);

CREATE INDEX IF NOT EXISTS idx_hospital_patients_patient ON hospital_patients (patient_id);

-- ===== Hospital staff accounts (roles) =====
CREATE TABLE IF NOT EXISTS hospital_users (
  id            SERIAL PRIMARY KEY,
  hospital_id   INTEGER NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  hospital_name VARCHAR(255) NOT NULL,  
  name          VARCHAR(255) NOT NULL,
  email         VARCHAR(255) NOT NULL,
  password_hash TEXT NOT NULL,
  role          VARCHAR(30) NOT NULL
                CHECK (role IN ('admin','data_entry','doctor','nurse','lab_technician','pharmacist')),
  status        VARCHAR(20) NOT NULL DEFAULT 'active'
                CHECK (status IN ('active','inactive')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id, hospital_id)          -- later lets other tables prove "this user belongs to this hospital"
);

-- Only active staff identities must be globally unique. Historical inactive addresses remain reusable.
CREATE UNIQUE INDEX IF NOT EXISTS uq_hospital_users_active_email ON hospital_users (lower(email)) WHERE status='active';
CREATE INDEX IF NOT EXISTS idx_hospital_users_hospital ON hospital_users (hospital_id, role);