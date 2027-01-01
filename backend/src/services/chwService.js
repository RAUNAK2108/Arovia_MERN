import { HomeVisit } from '../models/HomeVisit.js';
import { Patient } from '../models/Patient.js';
import { FollowUp } from '../models/FollowUp.js';
import { ROLES } from '../models/roles.js';
import { ForbiddenError, NotFoundError, ValidationAppError } from '../utils/errors.js';
import * as patientService from './patientService.js';
import { recordAudit } from './auditService.js';

function assertChwRole(currentUser) {
  if (![ROLES.HEALTH_WORKER, ROLES.ADMIN].includes(currentUser.role)) {
    throw new ForbiddenError('CHW mode is only available to health workers.');
  }
}

export async function dashboard(currentUser) {
  assertChwRole(currentUser);
  const now = new Date();

  const [upcoming, overdue, patientsAtFacility, pendingFollowUps] = await Promise.all([
    HomeVisit.find({ chwUserId: currentUser._id, status: 'PLANNED', scheduledFor: { $gte: now } }).sort({ scheduledFor: 1 }).limit(10),
    HomeVisit.find({ chwUserId: currentUser._id, status: 'PLANNED', scheduledFor: { $lt: now } }).sort({ scheduledFor: 1 }),
    Patient.countDocuments({ homeFacilityId: currentUser.facilityId }),
    FollowUp.countDocuments({ facilityId: currentUser.facilityId, status: 'SCHEDULED', dueDate: { $lte: now } }),
  ]);

  return { upcomingVisits: upcoming, overdueVisits: overdue, patientsAtFacility, pendingFollowUps };
}

export async function listHomeVisits(currentUser, { page = 1, pageSize = 20, status }) {
  assertChwRole(currentUser);
  const query = currentUser.role === ROLES.ADMIN ? {} : { chwUserId: currentUser._id };
  if (status) query.status = status;

  const skip = (page - 1) * pageSize;
  const [items, total] = await Promise.all([
    HomeVisit.find(query).sort({ scheduledFor: 1 }).skip(skip).limit(pageSize),
    HomeVisit.countDocuments(query),
  ]);
  return { items, total, page, pageSize };
}

export async function createHomeVisit(data, currentUser) {
  assertChwRole(currentUser);
  const patient = await patientService.getForAccess(data.patientId, currentUser);
  if (!data.reason || !data.scheduledFor) throw new ValidationAppError('reason and scheduledFor are required.');

  const visit = await HomeVisit.create({
    patientId: patient._id, facilityId: patient.homeFacilityId, chwUserId: currentUser._id,
    reason: data.reason, scheduledFor: data.scheduledFor,
  });
  await recordAudit({ actorUserId: currentUser._id, action: 'HOME_VISIT_SCHEDULED', resourceType: 'home_visit', resourceId: visit._id.toString(), facilityId: visit.facilityId });
  return visit;
}

export async function updateHomeVisit(visitId, data, currentUser) {
  assertChwRole(currentUser);
  const query = currentUser.role === ROLES.ADMIN ? { _id: visitId } : { _id: visitId, chwUserId: currentUser._id };
  const visit = await HomeVisit.findOne(query);
  if (!visit) throw new NotFoundError('Home visit not found.');

  if (data.status) visit.status = data.status;
  if (data.notes !== undefined) visit.notes = data.notes;
  if (data.status === 'COMPLETED') visit.completedAt = new Date();
  await visit.save();
  return visit;
}
