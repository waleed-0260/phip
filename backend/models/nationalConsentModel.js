const POLICY_VERSION = 'phip-national-treatment-v1';

function nationalAccessSql({ currentHospital, patient, ownerHospital }) {
  return `(
    EXISTS (
      SELECT 1 FROM hospitals actor
      JOIN hospitals origin ON origin.id = ${ownerHospital}
      WHERE actor.id = ${currentHospital}
        AND actor.status = 'approved' AND origin.status = 'approved'
        AND actor.license_number <> 'PHIP-ADMIN-001'
        AND origin.license_number <> 'PHIP-ADMIN-001'
    )
    AND (
      SELECT consent.status FROM national_patient_consent_events consent
      WHERE consent.patient_id = ${patient}
      ORDER BY consent.id DESC LIMIT 1
    ) = 'granted'
  )`;
}

async function lockNationalAccess(client, { hospitalId, ownerHospitalId, patientId }) {
  await client.query('SELECT id FROM patients WHERE id = $1 FOR SHARE', [patientId]);
  await client.query(
    'SELECT id FROM hospitals WHERE id IN ($1, $2) ORDER BY id FOR SHARE',
    [hospitalId, ownerHospitalId]
  );
  const { rows } = await client.query(
    `SELECT 1 WHERE ${nationalAccessSql({ currentHospital: '$1', ownerHospital: '$2', patient: '$3' })}`,
    [hospitalId, ownerHospitalId, patientId]
  );
  return rows.length > 0;
}

async function recordConsent(client, { patientId, hospitalId, staffId, status, initialOnly = false }) {
  await client.query('SELECT id FROM patients WHERE id = $1 FOR UPDATE', [patientId]);
  const { rows } = await client.query(
    `INSERT INTO national_patient_consent_events
       (patient_id, hospital_id, staff_id, status, policy_version)
     SELECT $1, $2, $3, $4, $5
     WHERE NOT $6::boolean OR NOT EXISTS (
       SELECT 1 FROM national_patient_consent_events WHERE patient_id = $1
     )
     RETURNING status, policy_version, recorded_at`,
    [patientId, hospitalId, staffId, status, POLICY_VERSION, initialOnly]
  );
  return rows[0];
}

module.exports = { nationalAccessSql, lockNationalAccess, recordConsent };
