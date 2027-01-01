import { Patient } from '../models/Patient.js';
import { Appointment } from '../models/Appointment.js';
import { Referral } from '../models/Referral.js';
import { TriageAssessment } from '../models/TriageAssessment.js';
import { ROLES } from '../models/roles.js';
import { ForbiddenError } from '../utils/errors.js';

// Deliberately has no model of its own — every number here is computed
// live from the same collections the rest of the app writes to, so the
// dashboard can never drift out of sync with reality.
//
// Note: the original Python backend had a separate QueueEntry model for
// walk-in facility check-ins; that module wasn't part of this port, so
// "active queue" here is approximated as today's CHECKED_IN appointments
// rather than a dedicated queue collection. Flagged here rather than
// silently guessed at.
export async function facilityOverview(facilityId, currentUser) {
  if (![ROLES.ADMIN, ROLES.FACILITY_ADMIN, ROLES.DOCTOR, ROLES.HEALTH_WORKER].includes(currentUser.role)) {
    throw new ForbiddenError('You are not permitted to view facility dashboards.');
  }
  if (currentUser.role !== ROLES.ADMIN && String(currentUser.facilityId) !== String(facilityId)) {
    throw new ForbiddenError("You may only view your own facility's dashboard.");
  }

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);

  const [
    totalPatients, appointmentsToday, completedAppointmentsToday, activeQueueLength,
    pendingIncomingReferrals, pendingTriageReviews,
  ] = await Promise.all([
    Patient.countDocuments({ homeFacilityId: facilityId }),
    Appointment.countDocuments({ facilityId, scheduledAt: { $gte: todayStart, $lte: todayEnd } }),
    Appointment.countDocuments({ facilityId, scheduledAt: { $gte: todayStart, $lte: todayEnd }, status: 'COMPLETED' }),
    Appointment.countDocuments({ facilityId, scheduledAt: { $gte: todayStart, $lte: todayEnd }, status: 'CHECKED_IN' }),
    Referral.countDocuments({ referredToFacilityId: facilityId, status: 'PENDING' }),
    TriageAssessment.countDocuments({ facilityId, status: 'PENDING_REVIEW' }),
  ]);

  return {
    facilityId: String(facilityId),
    totalPatients, appointmentsToday, completedAppointmentsToday, activeQueueLength,
    pendingIncomingReferrals, pendingTriageReviews,
    generatedAt: new Date().toISOString(),
  };
}
