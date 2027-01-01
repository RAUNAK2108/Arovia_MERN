import { User } from '../models/User.js';
import { ROLES } from '../models/roles.js';
import { hashPassword } from '../utils/password.js';
import { ConflictError, ForbiddenError, ValidationAppError } from '../utils/errors.js';
import { recordAudit } from './auditService.js';

// A FACILITY_ADMIN may only provision DOCTOR/HEALTH_WORKER accounts for
// their own facility — never ADMIN or another FACILITY_ADMIN. Only a
// platform ADMIN can grant those roles. Same restriction as the fix
// applied to the original Python backend's UserService.create().
const FACILITY_ADMIN_GRANTABLE_ROLES = new Set([ROLES.DOCTOR, ROLES.HEALTH_WORKER]);

export async function createByAdmin({ email, phone, fullName, password, role, facilityId }, currentUser) {
  if (currentUser.role === ROLES.FACILITY_ADMIN) {
    if (!FACILITY_ADMIN_GRANTABLE_ROLES.has(role)) {
      throw new ForbiddenError('Facility admins may only create doctor or health worker accounts.');
    }
    if (String(facilityId) !== String(currentUser.facilityId)) {
      throw new ForbiddenError('You may only create staff accounts for your own facility.');
    }
  }

  if (!Object.values(ROLES).includes(role)) {
    throw new ValidationAppError(`Invalid role: ${role}`);
  }

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) throw new ConflictError('An account with this email already exists.');

  const user = await User.create({
    email: email.toLowerCase(),
    phone,
    fullName,
    hashedPassword: await hashPassword(password),
    role,
    facilityId: facilityId || null,
    isVerified: true, // admin-provisioned staff accounts are trusted immediately
  });

  await recordAudit({
    actorUserId: currentUser._id,
    action: 'USER_PROVISIONED',
    resourceType: 'user',
    resourceId: user._id.toString(),
    facilityId: user.facilityId,
    metadata: { role: user.role },
  });

  return user;
}

export async function listUsers({ role, facilityId, page = 1, pageSize = 20 }, currentUser) {
  const query = {};
  if (role) query.role = role;

  // Non-admin staff are hard-scoped to their own facility regardless of
  // what facility_id was requested — same rule as the original backend.
  if (currentUser.role !== ROLES.ADMIN) {
    query.facilityId = currentUser.facilityId;
  } else if (facilityId) {
    query.facilityId = facilityId;
  }

  const skip = (page - 1) * pageSize;
  const [items, total] = await Promise.all([
    User.find(query).skip(skip).limit(pageSize).sort({ createdAt: -1 }),
    User.countDocuments(query),
  ]);
  return { items, total, page, pageSize };
}
