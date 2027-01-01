import { Appointment } from '../models/Appointment.js';
import { Referral } from '../models/Referral.js';
import { DiagnosticOrder } from '../models/DiagnosticOrder.js';
import { ClinicalRecord } from '../models/ClinicalRecord.js';
import { FollowUp } from '../models/FollowUp.js';
import * as patientService from './patientService.js';

// Reconstructs a single chronological view of a patient's journey by
// pulling from each module's own collection and merging — deliberately
// has no model of its own, same reasoning as the dashboard service.
export async function getPathway(patientId, currentUser) {
  const patient = await patientService.getForAccess(patientId, currentUser);

  const [appointments, referrals, diagnostics, records, followUps] = await Promise.all([
    Appointment.find({ patientId: patient._id }).sort({ scheduledAt: -1 }),
    Referral.find({ patientId: patient._id }).sort({ createdAt: -1 }),
    DiagnosticOrder.find({ patientId: patient._id }).sort({ createdAt: -1 }),
    ClinicalRecord.find({ patientId: patient._id }).sort({ occurredAt: -1 }),
    FollowUp.find({ patientId: patient._id }).sort({ dueDate: -1 }),
  ]);

  const events = [
    ...appointments.map(a => ({ type: 'APPOINTMENT', at: a.scheduledAt, data: a })),
    ...referrals.map(r => ({ type: 'REFERRAL', at: r.createdAt, data: r })),
    ...diagnostics.map(d => ({ type: 'DIAGNOSTIC', at: d.createdAt, data: d })),
    ...records.map(r => ({ type: 'CLINICAL_RECORD', at: r.occurredAt, data: r })),
    ...followUps.map(f => ({ type: 'FOLLOW_UP', at: f.dueDate, data: f })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at));

  return { patientId: patient._id, events };
}
