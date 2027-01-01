import mongoose from 'mongoose';
import { Appointment, NON_BLOCKING_STATUSES, TERMINAL_STATUSES } from '../models/Appointment.js';
import { Patient } from '../models/Patient.js';
import { ROLES } from '../models/roles.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationAppError } from '../utils/errors.js';
import * as patientService from './patientService.js';
import { recordAudit } from './auditService.js';
import * as notificationService from './notificationService.js';

// Never let a notification failure break the appointment action itself
// — a booked/cancelled appointment is the thing that actually matters;
// failing to notify about it is a secondary, logged-but-swallowed concern.
async function notifyPatientSafely(patient, { title, body, notificationType, facilityId }) {
  if (!patient.userId) return; // in-person-registered patient with no linked account — nothing to notify
  try {
    await notificationService.dispatch({ recipientUserId: patient.userId, patientId: patient._id, facilityId, title, body, notificationType });
  } catch (err) {
    console.error('Failed to dispatch appointment notification:', err.message);
  }
}

// Standard consultation slot length used purely for conflict detection —
// not a hard scheduling grid. Two appointments for the same doctor whose
// scheduledAt falls within this window of each other are double-booked.
// Same value/reasoning as the original Python backend.
const SLOT_MINUTES = 20;

// The allowed next statuses for each current status — independent of
// who is asking. A transition not listed here is rejected outright
// regardless of role, which also replaces the old "terminal status
// blocks edits, but only if no status field was sent at all" check:
// that check silently let a terminal appointment be reassigned to ANY
// other status (e.g. COMPLETED -> SCHEDULED) as long as a status value
// was present in the payload, because the guard only looked at whether
// data.status existed, never at whether the transition itself made
// sense. COMPLETED/CANCELLED/NO_SHOW map to [] here, which blocks that
// regression outright.
const ALLOWED_STATUS_TRANSITIONS = {
  SCHEDULED: ['CONFIRMED', 'CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
  CONFIRMED: ['CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
  CHECKED_IN: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

// Of the transitions ALLOWED_STATUS_TRANSITIONS permits in principle, a
// PATIENT may only ever trigger cancellation of their own appointment.
// Every clinical/operational status (confirmed, checked-in, in-progress,
// completed, no-show) is a staff action: merely *owning* the
// appointment must not be enough to set it, which was the actual
// reported vulnerability — getForAccess() only ever checked whether the
// patient could see this appointment, never what they were allowed to
// change on it.
const PATIENT_ALLOWED_STATUSES = new Set(['CANCELLED']);

async function hasDoctorConflict({ doctorUserId, scheduledAt, excludeAppointmentId }) {
  if (!doctorUserId) return false;
  const windowStart = new Date(scheduledAt.getTime() - SLOT_MINUTES * 60 * 1000);
  const windowEnd = new Date(scheduledAt.getTime() + SLOT_MINUTES * 60 * 1000);
  const query = {
    doctorUserId,
    scheduledAt: { $gt: windowStart, $lt: windowEnd },
    status: { $nin: NON_BLOCKING_STATUSES },
  };
  if (excludeAppointmentId) query._id = { $ne: excludeAppointmentId };
  const count = await Appointment.countDocuments(query);
  return count > 0;
}

export async function getForAccess(appointmentId, currentUser) {
  if (!mongoose.isValidObjectId(appointmentId)) throw new NotFoundError('Appointment not found.');
  const appointment = await Appointment.findById(appointmentId);
  if (!appointment) throw new NotFoundError('Appointment not found.');

  // Reuses patient-level authorization for the PATIENT-role case; staff
  // are scoped by facility, same as every other module.
  if (currentUser.role === ROLES.PATIENT) {
    await patientService.getForAccess(appointment.patientId, currentUser);
  } else if (currentUser.role !== ROLES.ADMIN) {
    if (String(currentUser.facilityId) !== String(appointment.facilityId)) {
      throw new ForbiddenError('You do not have access to this appointment.');
    }
  }
  return appointment;
}

export async function create(data, currentUser) {
  if (!data.patientId) throw new ValidationAppError('patientId is required.');
  const patient = await patientService.getForAccess(data.patientId, currentUser);

  if (currentUser.role !== ROLES.PATIENT && currentUser.role !== ROLES.ADMIN) {
    if (String(currentUser.facilityId) !== String(data.facilityId)) {
      throw new ForbiddenError('You may only book appointments at your own facility.');
    }
  }

  if (!data.facilityId || !data.scheduledAt) {
    throw new ValidationAppError('facilityId and scheduledAt are required.');
  }
  const scheduledAt = new Date(data.scheduledAt);
  if (Number.isNaN(scheduledAt.getTime())) throw new ValidationAppError('scheduledAt is not a valid date.');

  if (data.doctorUserId && (await hasDoctorConflict({ doctorUserId: data.doctorUserId, scheduledAt }))) {
    throw new ConflictError('This doctor already has an appointment around that time. Please choose a different slot.');
  }

  const appointment = await Appointment.create({
    patientId: patient._id,
    facilityId: data.facilityId,
    doctorUserId: data.doctorUserId || null,
    bookedByUserId: currentUser.role === ROLES.PATIENT ? null : currentUser._id,
    scheduledAt,
    appointmentType: data.appointmentType || 'IN_PERSON',
    reason: data.reason || null,
  });

  await recordAudit({
    actorUserId: currentUser._id,
    action: 'APPOINTMENT_CREATED',
    resourceType: 'appointment',
    resourceId: appointment._id.toString(),
    facilityId: appointment.facilityId,
    metadata: { patientId: patient._id.toString() },
  });

  await notifyPatientSafely(patient, {
    title: 'Appointment booked',
    body: `Your appointment is scheduled for ${scheduledAt.toLocaleString()}.`,
    notificationType: 'APPOINTMENT_BOOKED',
    facilityId: appointment.facilityId,
  });

  return appointment;
}

export async function update(appointmentId, data, currentUser) {
  let appointment = await getForAccess(appointmentId, currentUser);
  const isPatient = currentUser.role === ROLES.PATIENT;

  if (TERMINAL_STATUSES.includes(appointment.status) && !data.status) {
    throw new ConflictError(`Appointment is already ${appointment.status} and cannot be edited.`);
  }

  // Reassigning which doctor an appointment is with is a staff/clinical
  // operation, not something the patient who merely owns the
  // appointment gets to do.
  if (isPatient && data.doctorUserId !== undefined) {
    throw new ForbiddenError('Patients cannot reassign the doctor for an appointment.');
  }

  if (data.status && data.status !== appointment.status) {
    const allowedNext = ALLOWED_STATUS_TRANSITIONS[appointment.status] || [];
    if (!allowedNext.includes(data.status)) {
      throw new ConflictError(`Cannot change appointment status from ${appointment.status} to ${data.status}.`);
    }
    if (isPatient && !PATIENT_ALLOWED_STATUSES.has(data.status)) {
      throw new ForbiddenError('Patients may only cancel their own appointment, not set it to this status.');
    }
  }

  const nextDoctorId = data.doctorUserId !== undefined ? data.doctorUserId : appointment.doctorUserId;
  const nextScheduledAt = data.scheduledAt ? new Date(data.scheduledAt) : appointment.scheduledAt;
  if (nextDoctorId && (data.doctorUserId !== undefined || data.scheduledAt)) {
    if (await hasDoctorConflict({ doctorUserId: nextDoctorId, scheduledAt: nextScheduledAt, excludeAppointmentId: appointment._id })) {
      throw new ConflictError('This doctor already has an appointment around that time. Please choose a different slot.');
    }
  }

  const previousStatus = appointment.status;
  const wasRescheduled = Boolean(data.scheduledAt) && data.scheduledAt !== appointment.scheduledAt?.toISOString();

  const updateFields = {
    ...(data.scheduledAt && { scheduledAt: nextScheduledAt }),
    ...(data.doctorUserId !== undefined && { doctorUserId: data.doctorUserId }),
    ...(data.reason !== undefined && { reason: data.reason }),
    ...(data.status && { status: data.status }),
  };

  // Atomic, condition-guarded write instead of fetch-then-save: the
  // filter requires status to still match what getForAccess() read
  // above, so two concurrent requests both starting from e.g. SCHEDULED
  // (one cancelling, one checking in) can't both silently succeed and
  // overwrite each other — whichever commits first wins, and the loser
  // gets a clear conflict to retry against the new state rather than a
  // last-write-wins clobber.
  const updated = await Appointment.findOneAndUpdate(
    { _id: appointment._id, status: appointment.status },
    { $set: updateFields },
    { new: true }
  );
  if (!updated) {
    throw new ConflictError('This appointment was changed by someone else just now. Please refresh and try again.');
  }
  appointment = updated;

  await recordAudit({
    actorUserId: currentUser._id,
    action: 'APPOINTMENT_UPDATED',
    resourceType: 'appointment',
    resourceId: appointment._id.toString(),
    facilityId: appointment.facilityId,
  });

  // Notify on the events the spec calls out explicitly — cancellation,
  // confirmation, and reschedule. Patient-initiated changes don't notify
  // the patient about their own action.
  if (currentUser.role !== ROLES.PATIENT) {
    // Access to this appointment (and therefore this patient) was
    // already verified by getForAccess() at the top of this function —
    // a direct lookup here is safe and avoids re-running the full
    // access-check machinery for a notification side effect.
    const patientForNotice = await Patient.findById(appointment.patientId);
    if (patientForNotice) {
      if (data.status === 'CANCELLED' && previousStatus !== 'CANCELLED') {
        await notifyPatientSafely(patientForNotice, { title: 'Appointment cancelled', body: `Your appointment scheduled for ${appointment.scheduledAt.toLocaleString()} has been cancelled.`, notificationType: 'APPOINTMENT_CANCELLED', facilityId: appointment.facilityId });
      } else if (data.status === 'CONFIRMED' && previousStatus !== 'CONFIRMED') {
        await notifyPatientSafely(patientForNotice, { title: 'Appointment confirmed', body: `Your appointment for ${appointment.scheduledAt.toLocaleString()} is confirmed.`, notificationType: 'APPOINTMENT_CONFIRMED', facilityId: appointment.facilityId });
      } else if (wasRescheduled) {
        await notifyPatientSafely(patientForNotice, { title: 'Appointment rescheduled', body: `Your appointment has been moved to ${appointment.scheduledAt.toLocaleString()}.`, notificationType: 'APPOINTMENT_RESCHEDULED', facilityId: appointment.facilityId });
      }
    }
  }

  return appointment;
}

export async function listForCurrentUser({ page = 1, pageSize = 20 }, currentUser) {
  const query = {};
  if (currentUser.role === ROLES.PATIENT) {
    const patient = await patientService.getMyRecord(currentUser);
    query.patientId = patient._id;
  } else if (currentUser.role !== ROLES.ADMIN) {
    query.facilityId = currentUser.facilityId;
  }

  const skip = (page - 1) * pageSize;
  const [items, total] = await Promise.all([
    Appointment.find(query).skip(skip).limit(pageSize).sort({ scheduledAt: -1 }),
    Appointment.countDocuments(query),
  ]);
  return { items, total, page, pageSize };
}
