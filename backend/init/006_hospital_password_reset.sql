-- Hospital password reset support.
-- Registration already verifies the email code; these columns keep the
-- verified registration email on the hospital row so it can receive resets.
-- Reset tokens are stored as SHA-256 hashes only and are single-use.

ALTER TABLE hospitals ADD COLUMN IF NOT EXISTS email VARCHAR(255);
ALTER TABLE hospitals ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE hospitals ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_hospitals_email ON hospitals (lower(email));

CREATE TABLE IF NOT EXISTS hospital_password_resets (
  id           SERIAL PRIMARY KEY,
  hospital_id  INTEGER NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  token_hash   VARCHAR(64) NOT NULL UNIQUE,
  expires_at   TIMESTAMPTZ NOT NULL,
  used_at      TIMESTAMPTZ NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hospital_password_resets_hospital
  ON hospital_password_resets(hospital_id);
