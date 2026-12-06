const auditModel = require('../models/auditModel');

async function recordAudit(data) {
  try {
    await auditModel.log(data);
  } catch (err) {
    console.error('Failed to write audit log:', err.message);
  }
}

async function recordShareEvent({ hospitalId, action, requestId, details }) {
  await recordAudit({
    hospitalId,
    action,
    entityType: 'share_request',
    entityId: requestId || null,
    details,
  });
}

async function recordSharedPrescriptionReads({ patientId, readerHospitalId, ownerHospitalIds }) {
  for (const ownerHospitalId of ownerHospitalIds) {
    const audit = {
      action: 'national_network.prescriptions_read',
      entityType: 'patient',
      entityId: null,
      details: { patientId, readerHospitalId, ownerHospitalId },
    };

    await recordAudit({ ...audit, hospitalId: readerHospitalId });
    await recordAudit({ ...audit, hospitalId: ownerHospitalId });
  }
}

module.exports = { recordShareEvent, recordSharedPrescriptionReads };
