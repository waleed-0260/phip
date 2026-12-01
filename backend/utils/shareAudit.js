const auditModel = require('../models/auditModel');
const shareRequestModel = require('../models/shareRequestModel');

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
    const requestId = await shareRequestModel.findActiveGrantBetweenHospitals(
      readerHospitalId,
      ownerHospitalId
    );
    const audit = {
      action: 'share_request.prescriptions_read',
      entityType: 'share_request',
      entityId: requestId,
      details: { patientId, requestId },
    };

    await recordAudit({ ...audit, hospitalId: readerHospitalId });
    await recordAudit({ ...audit, hospitalId: ownerHospitalId });
  }
}

module.exports = { recordShareEvent, recordSharedPrescriptionReads };
