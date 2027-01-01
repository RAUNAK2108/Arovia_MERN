import { AmbulanceDispatch } from '../models/AmbulanceDispatch.js';
import { Patient } from '../models/Patient.js';
import { User } from '../models/User.js';
import { ROLES } from '../models/roles.js';
import { ForbiddenError, NotFoundError, ValidationAppError } from '../utils/errors.js';
import * as patientService from './patientService.js';

export async function create(data, currentUser) {
  let patient;
  if (currentUser.role === ROLES.PATIENT) {
    patient = await patientService.getMyRecord(currentUser);
    if (data.patientId && String(data.patientId) !== String(patient._id)) throw new ForbiddenError('You can only request transport for your own patient record.');
  } else {
    if (!data.patientId) throw new ValidationAppError('patientId is required for staff-created dispatch requests.');
    patient = await patientService.getForAccess(data.patientId, currentUser);
  }
  return AmbulanceDispatch.create({
    patientId: patient._id,
    requestedByUserId: currentUser._id,
    facilityId: patient.homeFacilityId,
    reason: data.reason,
    pickupAddress: data.pickupAddress,
    callbackPhone: data.callbackPhone || patient.phone || currentUser.phone || null,
    priority: data.priority || 'URGENT',
    status: 'REQUESTED',
    externalProvider: 'not_connected',
    isDemo: false,
  });
}

export async function list(currentUser, { page = 1, pageSize = 50 } = {}) {
  const query = {};
  if (currentUser.role === ROLES.PATIENT) {
    const patient = await Patient.findOne({ userId: currentUser._id });
    if (!patient) return { items: [], total: 0, page, pageSize };
    query.patientId = patient._id;
  } else if (currentUser.role !== ROLES.ADMIN) {
    query.facilityId = currentUser.facilityId;
  }
  const skip = (page - 1) * pageSize;
  const [items, total] = await Promise.all([
    AmbulanceDispatch.find(query).sort({ createdAt: -1 }).skip(skip).limit(pageSize),
    AmbulanceDispatch.countDocuments(query),
  ]);
  return { items, total, page, pageSize };
}

export async function updateStatus(dispatchId, data, currentUser) {
  if (![ROLES.ADMIN, ROLES.FACILITY_ADMIN, ROLES.DOCTOR, ROLES.HEALTH_WORKER].includes(currentUser.role)) {
    throw new ForbiddenError('Only authorized care staff can update dispatch status.');
  }
  const dispatch = await AmbulanceDispatch.findById(dispatchId);
  if (!dispatch) throw new NotFoundError('Ambulance dispatch request not found.');
  if (currentUser.role !== ROLES.ADMIN && String(dispatch.facilityId) !== String(currentUser.facilityId)) {
    throw new ForbiddenError('You do not have access to this facility dispatch.');
  }
  dispatch.status = data.status;
  if (data.assignedWorkerUserId !== undefined) {
    if (data.assignedWorkerUserId === null) {
      dispatch.assignedWorkerUserId = null;
    } else {
      const assignee = await User.findById(data.assignedWorkerUserId).select('role facilityId isActive');
      if (!assignee || !assignee.isActive || ![ROLES.HEALTH_WORKER, ROLES.DOCTOR, ROLES.FACILITY_ADMIN].includes(assignee.role)) {
        throw new ValidationAppError('Assignee must be an active doctor, health worker, or facility admin.');
      }
      if (currentUser.role !== ROLES.ADMIN && String(assignee.facilityId) !== String(dispatch.facilityId)) {
        throw new ForbiddenError('Assignee must belong to the dispatch facility.');
      }
      dispatch.assignedWorkerUserId = assignee._id;
    }
  }
  const now = new Date();
  if (data.status === 'ACKNOWLEDGED' && !dispatch.acknowledgedAt) dispatch.acknowledgedAt = now;
  if (data.status === 'EN_ROUTE' && !dispatch.enRouteAt) dispatch.enRouteAt = now;
  if (data.status === 'ARRIVED' && !dispatch.arrivedAt) dispatch.arrivedAt = now;
  if (['COMPLETED', 'CANCELLED'].includes(data.status)) dispatch.completedAt = now;
  await dispatch.save();
  return dispatch;
}
