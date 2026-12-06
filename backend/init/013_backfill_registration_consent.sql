BEGIN;

ALTER TABLE national_patient_consent_events
  ALTER COLUMN staff_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'staff'
    CHECK (
      (source = 'staff' AND staff_id IS NOT NULL) OR
      (source = 'registration_backfill' AND staff_id IS NULL AND status = 'granted')
    );

-- The network operator confirmed that existing patients consented at registration.
-- Record that provenance without attributing the decision to an individual staff member.
INSERT INTO national_patient_consent_events
  (patient_id, hospital_id, staff_id, status, policy_version, source)
SELECT patient.id, patient.created_by_hospital_id, NULL, 'granted',
       'phip-national-treatment-v1', 'registration_backfill'
FROM patients patient
WHERE NOT EXISTS (
  SELECT 1
  FROM national_patient_consent_events event
  WHERE event.patient_id = patient.id
);

COMMIT;
