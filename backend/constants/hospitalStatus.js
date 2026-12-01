const HOSPITAL_STATUS = Object.freeze({
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
});

const HOSPITAL_STATUS_LIST = Object.freeze(Object.values(HOSPITAL_STATUS));

const HOSPITAL_STATUS_ERROR_CODES = Object.freeze({
  [HOSPITAL_STATUS.PENDING]: 'HOSPITAL_PENDING_APPROVAL',
  [HOSPITAL_STATUS.REJECTED]: 'HOSPITAL_REJECTED',
});

function isHospitalStatus(value) {
  return HOSPITAL_STATUS_LIST.includes(value);
}

module.exports = {
  HOSPITAL_STATUS,
  HOSPITAL_STATUS_LIST,
  HOSPITAL_STATUS_ERROR_CODES,
  isHospitalStatus,
};
