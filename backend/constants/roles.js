const ROLES = Object.freeze({
  ADMIN: 'admin',
  DOCTOR: 'doctor',
  DATA_ENTRY: 'data_entry',
});

const ROLE_LIST = Object.freeze(Object.values(ROLES));

function isRole(value) {
  return ROLE_LIST.includes(value);
}

module.exports = { ROLES, ROLE_LIST, isRole };
