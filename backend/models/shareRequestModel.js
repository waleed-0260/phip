const pool = require('../config/db');

const REQUEST_COLUMNS = `
  id, batch_id, patient_id, requesting_hospital_id, owner_hospital_id, scope,
  status, reason, requested_by, requested_at, responded_by, responded_at,
  response_note, consent_note, expires_at
`;

// Only an approved hospital pair can expose full clinical records.
// Legacy per-patient grants are restricted to prescriptions and cannot authorize edits.
function hasActiveHospitalConnectionSql({ currentHospital, patient, ownerHospital }) {
  return `EXISTS (
    SELECT 1 FROM hospital_connections hc
    JOIN hospitals authoring_hospital ON authoring_hospital.id = ${ownerHospital}
    WHERE authoring_hospital.status='approved'
      AND ${patient} IS NOT NULL
      AND hc.status='approved'
      AND ((hc.requesting_hospital_id=${currentHospital}
            AND hc.receiving_hospital_id=${ownerHospital})
        OR (hc.receiving_hospital_id=${currentHospital}
            AND hc.requesting_hospital_id=${ownerHospital}))
  )`;
}

// Retain explicitly approved legacy prescription access without widening it
// to records. A bilateral revocation overrides older directional grants.
function hasActiveShareSql({ currentHospital, patient, ownerHospital }) {
  const hospitalWide = hasActiveHospitalConnectionSql({
    currentHospital, patient, ownerHospital,
  });
  return `(
    EXISTS (
      SELECT 1 FROM data_share_requests r
      JOIN hospitals authoring_hospital ON authoring_hospital.id = ${ownerHospital}
      WHERE authoring_hospital.status='approved'
        AND r.requesting_hospital_id=${currentHospital}
        AND r.owner_hospital_id=${ownerHospital}
        AND r.patient_id=${patient}
        AND r.scope='prescriptions'
        AND r.status='approved' AND r.expires_at>NOW()
        AND NOT EXISTS (
          SELECT 1 FROM hospital_connections veto
          WHERE veto.ever_revoked = TRUE AND veto.status <> 'approved'
            AND ((veto.requesting_hospital_id=${currentHospital}
                  AND veto.receiving_hospital_id=${ownerHospital})
              OR (veto.receiving_hospital_id=${currentHospital}
                  AND veto.requesting_hospital_id=${ownerHospital}))
        )
    )
    OR ${hospitalWide}
  )`;
}

async function findLink(patientId, hospitalId) {
  const { rows } = await pool.query(
    `SELECT hp.patient_id, hp.hospital_id, hp.status, h.name AS hospital_name
     FROM hospital_patients hp
     JOIN hospitals h ON h.id = hp.hospital_id
     WHERE hp.patient_id = $1 AND hp.hospital_id = $2 AND hp.status <> 'revoked'`,
    [patientId, hospitalId]
  );

  return rows[0] || null;
}

async function listOtherHospitals(patientId, requestingHospitalId) {
  const { rows } = await pool.query(
    `SELECT h.id AS hospital_id, h.name AS hospital_name
     FROM hospital_patients hp
     JOIN hospitals h ON h.id = hp.hospital_id
     WHERE hp.patient_id = $1 AND hp.hospital_id <> $2 AND hp.status <> 'revoked'
     ORDER BY h.name ASC, h.id ASC`,
    [patientId, requestingHospitalId]
  );

  return rows;
}

async function createBulk(patientId, requestingHospitalId, requestedBy, reason, batchId) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO data_share_requests
         (batch_id, patient_id, requesting_hospital_id, owner_hospital_id, scope, reason, requested_by)
       SELECT $5, hp.patient_id, $2, hp.hospital_id, 'prescriptions', $3, $4
       FROM hospital_patients hp
       WHERE hp.patient_id = $1
         AND hp.hospital_id <> $2
         AND hp.status <> 'revoked'
         AND NOT EXISTS (
           SELECT 1 FROM data_share_requests r
           WHERE r.patient_id = hp.patient_id
             AND r.requesting_hospital_id = $2
             AND r.owner_hospital_id = hp.hospital_id
             AND r.scope = 'prescriptions'
             AND r.status = 'approved' AND r.expires_at > NOW()
         )
       ON CONFLICT DO NOTHING
       RETURNING id, owner_hospital_id`,
      [patientId, requestingHospitalId, reason, requestedBy, batchId]
    );
    await client.query('COMMIT');
    return rows;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      console.error('Rollback failed:', rollbackErr.message);
    }
    throw err;
  } finally {
    client.release();
  }
}

async function findPending(patientId, requestingHospitalId, ownerHospitalId) {
  const { rows } = await pool.query(
    `SELECT ${REQUEST_COLUMNS}
     FROM data_share_requests
     WHERE patient_id = $1 AND requesting_hospital_id = $2
       AND owner_hospital_id = $3 AND scope = 'prescriptions'
       AND status = 'pending'
     ORDER BY requested_at DESC, id DESC
     LIMIT 1`,
    [patientId, requestingHospitalId, ownerHospitalId]
  );

  return rows[0] || null;
}

async function createSingle(patientId, requestingHospitalId, ownerHospitalId, requestedBy, reason) {
  const { rows } = await pool.query(
    `INSERT INTO data_share_requests
       (patient_id, requesting_hospital_id, owner_hospital_id, scope, reason, requested_by)
     VALUES ($1, $2, $3, 'prescriptions', $4, $5)
     ON CONFLICT DO NOTHING
     RETURNING ${REQUEST_COLUMNS}`,
    [patientId, requestingHospitalId, ownerHospitalId, reason, requestedBy]
  );

  return rows[0] || null;
}

async function listLatestByOwner(patientId, requestingHospitalId) {
  const { rows } = await pool.query(
    `SELECT DISTINCT ON (owner_hospital_id)
       id, batch_id, owner_hospital_id, status, reason, response_note, requested_at, expires_at
     FROM data_share_requests
     WHERE patient_id = $1 AND requesting_hospital_id = $2 AND scope = 'prescriptions'
     ORDER BY owner_hospital_id, requested_at DESC, id DESC`,
    [patientId, requestingHospitalId]
  );

  return rows;
}

async function findById(id) {
  const { rows } = await pool.query(
    `SELECT ${REQUEST_COLUMNS} FROM data_share_requests WHERE id = $1`,
    [id]
  );

  return rows[0] || null;
}

function buildInboxQuery(hospitalId, status, limit, offset) {
  const values = [hospitalId];
  let statusClause = '';

  if (status) {
    values.push(status);
    statusClause = `AND r.status = $${values.length}`;
  }
  values.push(limit, offset);

  return {
    sql: `SELECT
            ${REQUEST_COLUMNS.split(',')
              .map((column) => `r.${column.trim()}`)
              .join(', ')},
            oh.name AS owner_hospital_name,
            rh.name AS requesting_hospital_name,
            p.phip_id, p.full_name AS patient_full_name
          FROM data_share_requests r
          JOIN hospitals oh ON oh.id = r.owner_hospital_id
          JOIN hospitals rh ON rh.id = r.requesting_hospital_id
          JOIN patients p ON p.id = r.patient_id
          WHERE r.owner_hospital_id = $1 ${statusClause}
          ORDER BY r.requested_at DESC, r.id DESC
          LIMIT $${values.length - 1} OFFSET $${values.length}`,
    countSql: `SELECT COUNT(*)::int AS total
               FROM data_share_requests r
               WHERE r.owner_hospital_id = $1 ${statusClause}`,
    values,
  };
}

async function listIncoming(hospitalId, { status, limit, offset } = {}) {
  const { sql, values } = buildInboxQuery(hospitalId, status, limit, offset);
  const { rows } = await pool.query(sql, values);
  return rows;
}

async function countIncoming(hospitalId, status) {
  const { countSql, values } = buildInboxQuery(hospitalId, status, 1, 0);
  const { rows } = await pool.query(countSql, values.slice(0, status ? 2 : 1));
  return rows[0].total;
}

function buildOutboxQuery(hospitalId, status, limit, offset) {
  const values = [hospitalId];
  let statusClause = '';

  if (status) {
    values.push(status);
    statusClause = `AND r.status = $${values.length}`;
  }
  values.push(limit, offset);

  return {
    sql: `SELECT
            ${REQUEST_COLUMNS.split(',')
              .map((column) => `r.${column.trim()}`)
              .join(', ')},
            oh.name AS owner_hospital_name,
            rh.name AS requesting_hospital_name,
            p.phip_id, p.full_name AS patient_full_name
          FROM data_share_requests r
          JOIN hospitals oh ON oh.id = r.owner_hospital_id
          JOIN hospitals rh ON rh.id = r.requesting_hospital_id
          JOIN patients p ON p.id = r.patient_id
          WHERE r.requesting_hospital_id = $1 ${statusClause}
          ORDER BY r.requested_at DESC, r.id DESC
          LIMIT $${values.length - 1} OFFSET $${values.length}`,
    countSql: `SELECT COUNT(*)::int AS total
               FROM data_share_requests r
               WHERE r.requesting_hospital_id = $1 ${statusClause}`,
    values,
  };
}

async function listOutgoing(hospitalId, { status, limit, offset } = {}) {
  const { sql, values } = buildOutboxQuery(hospitalId, status, limit, offset);
  const { rows } = await pool.query(sql, values);
  return rows;
}

async function countOutgoing(hospitalId, status) {
  const { countSql, values } = buildOutboxQuery(hospitalId, status, 1, 0);
  const { rows } = await pool.query(countSql, values.slice(0, status ? 2 : 1));
  return rows[0].total;
}

async function respondInTransaction(id, hospitalId, ownershipColumn, expectedStatus, assignments, values) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const params = [...values, id, hospitalId];
    const { rows } = await client.query(
      `UPDATE data_share_requests
       SET ${assignments.join(', ')}
       WHERE id = $${params.length - 1} AND status = '${expectedStatus}'
         AND ${ownershipColumn} = $${params.length}
       RETURNING ${REQUEST_COLUMNS}`,
      params
    );
    const row = rows[0] || null;

    await client.query(row ? 'COMMIT' : 'ROLLBACK');
    return row;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      console.error('Rollback failed:', rollbackErr.message);
    }
    throw err;
  } finally {
    client.release();
  }
}

async function approve(id, hospitalId, staffId, expiresInDays, consentNote) {
  return respondInTransaction(
    id,
    hospitalId,
    'owner_hospital_id',
    'pending',
    [
      "status = 'approved'",
      'responded_by = $1',
      'responded_at = NOW()',
      'consent_note = $2',
      "expires_at = NOW() + ($3::int * INTERVAL '1 day')",
    ],
    [staffId, consentNote, expiresInDays]
  );
}

async function reject(id, hospitalId, staffId, note) {
  return respondInTransaction(
    id,
    hospitalId,
    'owner_hospital_id',
    'pending',
    ["status = 'rejected'", 'responded_by = $1', 'responded_at = NOW()', 'response_note = $2'],
    [staffId, note]
  );
}

async function revoke(id, hospitalId, staffId) {
  return respondInTransaction(
    id,
    hospitalId,
    'owner_hospital_id',
    'approved',
    ["status = 'revoked'", 'responded_by = $1', 'responded_at = NOW()'],
    [staffId]
  );
}

async function cancel(id, hospitalId) {
  return respondInTransaction(
    id,
    hospitalId,
    'requesting_hospital_id',
    'pending',
    ["status = 'cancelled'", 'responded_at = NOW()'],
    []
  );
}

async function cancelBatch(batchId, hospitalId) {
  const { rows } = await pool.query(
    `UPDATE data_share_requests
     SET status = 'cancelled', responded_at = NOW()
     WHERE batch_id = $1 AND requesting_hospital_id = $2 AND status = 'pending'
     RETURNING id, patient_id, owner_hospital_id`,
    [batchId, hospitalId]
  );

  return rows;
}

async function findActiveGrantBetweenHospitals(hospitalA, hospitalB) {
  const { rows } = await pool.query(
    `SELECT id
     FROM data_share_requests
     WHERE ((requesting_hospital_id = $1 AND owner_hospital_id = $2)
        OR (requesting_hospital_id = $2 AND owner_hospital_id = $1))
       AND scope = 'prescriptions' AND status = 'approved' AND expires_at > NOW()
     ORDER BY expires_at DESC, id DESC
     LIMIT 1`,
    [hospitalA, hospitalB]
  );

  return rows[0]?.id ?? null;
}

module.exports = {
  REQUEST_COLUMNS,
  hasActiveShareSql,
  hasActiveHospitalConnectionSql,
  findLink:
  listOtherHospitals,
  createBulk,
  findPending,
  createSingle,
  listLatestByOwner,
  findById,
  listIncoming,
  countIncoming,
  listOutgoing,
  countOutgoing,
  approve,
  reject,
  revoke,
  cancel,
  cancelBatch,
  findActiveGrantBetweenHospitals,
};
