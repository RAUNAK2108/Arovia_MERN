import { DiagnosticOrder } from '../models/DiagnosticOrder.js';
import { ROLES } from '../models/roles.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationAppError } from '../utils/errors.js';
import * as patientService from './patientService.js';
import { recordAudit } from './auditService.js';

export async function create(data, currentUser) {
  if (![ROLES.DOCTOR, ROLES.ADMIN].includes(currentUser.role)) {
    throw new ForbiddenError('Only a doctor can order a diagnostic test.');
  }
  const patient = await patientService.getForAccess(data.patientId, currentUser);
  if (!data.testName) throw new ValidationAppError('testName is required.');

  const order = await DiagnosticOrder.create({
    patientId: patient._id,
    facilityId: currentUser.role === ROLES.ADMIN ? (data.facilityId || currentUser.facilityId) : currentUser.facilityId,
    orderedByUserId: currentUser._id,
    consultationId: data.consultationId || null,
    testName: data.testName,
    notes: data.notes || null,
  });

  await recordAudit({
    actorUserId: currentUser._id, action: 'DIAGNOSTIC_ORDERED', resourceType: 'diagnostic_order',
    resourceId: order._id.toString(), facilityId: order.facilityId, metadata: { patientId: patient._id.toString(), testName: data.testName },
  });
  return order;
}

async function getForAccess(orderId, currentUser) {
  const order = await DiagnosticOrder.findById(orderId);
  if (!order) throw new NotFoundError('Diagnostic order not found.');
  await patientService.getForAccess(order.patientId, currentUser);
  return order;
}

export async function listForPatient(patientId, { page = 1, pageSize = 20 }, currentUser) {
  await patientService.getForAccess(patientId, currentUser);
  const query = { patientId };
  const skip = (page - 1) * pageSize;
  const [items, total] = await Promise.all([
    DiagnosticOrder.find(query).sort({ createdAt: -1 }).skip(skip).limit(pageSize),
    DiagnosticOrder.countDocuments(query),
  ]);
  return { items, total, page, pageSize };
}

export async function submitResult(orderId, { resultData, resultSummary }, currentUser) {
  if (currentUser.role === ROLES.PATIENT) throw new ForbiddenError('Patients cannot submit diagnostic results.');
  const order = await getForAccess(orderId, currentUser);
  if (order.status === 'COMPLETED' || order.status === 'CANCELLED') {
    throw new ConflictError(`This order is already ${order.status.toLowerCase()} and cannot be updated.`);
  }

  order.resultData = resultData ?? order.resultData;
  order.resultSummary = resultSummary ?? order.resultSummary;
  order.resultEnteredByUserId = currentUser._id;
  order.status = 'COMPLETED';
  order.completedAt = new Date();
  await order.save();
  return order;
}
