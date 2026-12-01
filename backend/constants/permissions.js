const { ROLES } = require('./roles');

const PERMISSIONS = Object.freeze([
  'dashboard:view',
  'patient:read',
  'patient:write',
  'record:read',
  'record:write',
  'prescription:read',
  'prescription:write',
  'share:request',
  'share:manage',
  'audit:read',
  'roles:manage',
  'hospital:manage',
]);

const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.ADMIN]: PERMISSIONS,
  [ROLES.DOCTOR]: Object.freeze([
    'dashboard:view',
    'patient:read',
    'record:read',
    'record:write',
    'prescription:read',
    'prescription:write',
    'share:request',
  ]),
  [ROLES.DATA_ENTRY]: Object.freeze([
    'dashboard:view',
    'patient:read',
    'patient:write',
  ]),
});

function can(role, permission) {
  if (!role) {
    return false;
  }

  return (ROLE_PERMISSIONS[role] || []).includes(permission);
}

module.exports = { PERMISSIONS, ROLE_PERMISSIONS, can };
