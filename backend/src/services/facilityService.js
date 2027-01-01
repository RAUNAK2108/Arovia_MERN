import { Facility } from '../models/Facility.js';
import { User } from '../models/User.js';
import { ROLES } from '../models/roles.js';
import { ForbiddenError, NotFoundError } from '../utils/errors.js';

export async function list({ page = 1, pageSize = 50 } = {}) {
  const skip = (page - 1) * pageSize;
  const [items, total] = await Promise.all([
    Facility.find({ isActive: true }).skip(skip).limit(pageSize).sort({ name: 1 }),
    Facility.countDocuments({ isActive: true }),
  ]);
  return { items, total, page, pageSize };
}

export async function getById(facilityId) {
  const facility = await Facility.findById(facilityId);
  if (!facility) throw new NotFoundError('Facility not found.');
  return facility;
}

export async function create(data, currentUser) {
  if (currentUser.role !== ROLES.ADMIN) {
    throw new ForbiddenError('Only platform admins can create facilities.');
  }
  return Facility.create(data);
}

// Deliberately minimal fields returned (id + name only) — this is shown
// to patients picking a doctor to book with, never contact details or
// other staff PII, same privacy boundary as the original backend.
export async function listFacilityDoctors(facilityId) {
  const doctors = await User.find({ role: ROLES.DOCTOR, facilityId, isActive: true }).select('fullName');
  return doctors.map(d => ({ id: d._id.toString(), fullName: d.fullName }));
}
