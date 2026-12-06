const pool = require('../config/db');

const PUBLIC_COLUMNS = `
  id, hospital_id, action, entity_type, entity_id, details, created_at
`;

function normalizeLimit(value, fallback = 50, max = 100) {
  const limit = Number(value);
  if (!Number.isInteger(limit) || limit <= 0) {
    return fallback;
  }
  return Math.min(limit, max);
}

function normalizeOffset(value) {
  const offset = Number(value);
  if (!Number.isInteger(offset) || offset < 0) {
    return 0;
  }
  return offset;
}

function actorFor(req) {
  return {
    staffId: req.staff?.id ?? null,
    name: req.staff?.name ?? req.hospital?.name ?? null,
    role: req.staff?.is_platform_admin ? 'platform_admin' : req.role ?? null,
  };
}

async function log({ hospitalId, action, entityType, entityId, details, actor }, db = pool) {
  const { rows } = await db.query(
    `INSERT INTO hospital_audit_logs
       (hospital_id, action, entity_type, entity_id, details, actor_staff_id, actor_name, actor_role)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING ${PUBLIC_COLUMNS}`,
    [
      hospitalId, action, entityType || null, entityId || null,
      details ? JSON.stringify(details) : null,
      actor?.staffId ?? null, actor?.name ?? null, actor?.role ?? null,
    ]
  );

  return rows[0];
}

const summaries = new Map(Object.entries({
  'auth.signed_in': 'Signed in.',
  'patient.registered': 'Registered a patient.',
  'patient.linked': 'Linked an existing patient to the hospital.',
  'patient.list_read': 'Viewed the patient list.',
  'patient.read': 'Viewed a patient profile.',
  'patient.viewed': 'Viewed a patient profile.',
  'patient.updated': 'Updated a patient profile.',
  'patient.link_updated': 'Updated a patient’s hospital link.',
  'patient.consent_granted': 'Recorded consent for national sharing.',
  'patient.consent_restricted': 'Restricted national sharing consent.',
  'patient.consent_withdrawn': 'Recorded withdrawal of national sharing consent.',
  'record.list_read': 'Viewed a list of medical records.',
  'record.viewed': 'Viewed a medical record.',
  'record.history_read': 'Viewed the change history of a medical record.',
  'record.created': 'Created a medical record.',
  'record.shared_created': 'Another hospital created a record for a shared patient.',
  'record.updated': 'Updated a medical record.',
  'record.versioned_update': 'Updated a medical record.',
  'record.deleted': 'Removed a medical record.',
  'prescription.list_read': 'Viewed a list of prescriptions.',
  'prescription.viewed': 'Viewed a prescription.',
  'prescription.created': 'Created a prescription.',
  'prescription.updated': 'Updated a prescription.',
  'prescription.deleted': 'Removed a prescription.',
  'national_network.prescriptions_read': 'Accessed a shared prescription.',
  'hospital_user.created': 'Added a hospital staff account.',
  'hospital_user.role_updated': 'Changed a staff member’s role.',
  'hospital_user.deactivated': 'Deactivated a hospital staff account.',
  'hospital.approved': 'Approved a hospital.',
  'hospital.rejected': 'Rejected a hospital.',
  'profile.updated': 'Updated the hospital profile.',
  'access.denied': 'An action was blocked by access controls.',
}));

function scope(hospitalId, staffId) {
  if (hospitalId === undefined) return { where: '', values: [] };
  if (staffId === undefined) return { where: 'WHERE log.hospital_id = $1', values: [hospitalId] };
  return {
    where: 'WHERE log.hospital_id = $1 AND log.actor_staff_id = $2',
    values: [hospitalId, staffId],
  };
}

async function listActivity({ hospitalId, staffId, limit, offset, includeTotal = true }) {
  const { where, values } = scope(hospitalId, staffId);
  const safeLimit = normalizeLimit(limit);
  const safeOffset = normalizeOffset(offset);
  const [page, count] = await Promise.all([
    pool.query(
      `SELECT log.id, log.action, log.actor_name, log.actor_role, log.created_at,
              hospital.name AS hospital_name
       FROM hospital_audit_logs log JOIN hospitals hospital ON hospital.id = log.hospital_id
       ${where}
       ORDER BY log.created_at DESC, log.id DESC
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, safeLimit, safeOffset]
    ),
    includeTotal
      ? pool.query(`SELECT COUNT(*)::int AS total FROM hospital_audit_logs log ${where}`, values)
      : null,
  ]);

  return {
    logs: page.rows.map((row) => ({
      id: row.id,
      summary: summaries.get(row.action) ?? 'An earlier activity was recorded.',
      actorName: row.actor_name,
      actorRole: row.actor_role,
      hospitalName: row.hospital_name,
      createdAt: row.created_at,
    })),
    pagination: { limit: safeLimit, offset: safeOffset, total: count?.rows[0].total ?? 0 },
  };
}

module.exports = { log, actorFor, listActivity };
