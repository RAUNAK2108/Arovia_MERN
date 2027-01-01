// Mirrors the original UserRole enum in app/models/user.py exactly — do
// not add roles here without checking whether the RBAC middleware and
// every route's role checks need updating too.
export const ROLES = Object.freeze({
  PATIENT: 'PATIENT',
  DOCTOR: 'DOCTOR',
  HEALTH_WORKER: 'HEALTH_WORKER',
  FACILITY_ADMIN: 'FACILITY_ADMIN',
  ADMIN: 'ADMIN',
});

export const ROLE_VALUES = Object.values(ROLES);
