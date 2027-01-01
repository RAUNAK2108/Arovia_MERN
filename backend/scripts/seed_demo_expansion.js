
/**
 * Arovia additive demo-data expansion.
 * Run from backend: node scripts/seed_demo_final.js
 * Does not delete or reset existing records.
 */
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Patient } from '../src/models/Patient.js';
import { Facility } from '../src/models/Facility.js';
import { Appointment } from '../src/models/Appointment.js';
import { Prescription } from '../src/models/Prescription.js';
import { Referral } from '../src/models/Referral.js';
import { DiagnosticOrder } from '../src/models/DiagnosticOrder.js';
import { TriageAssessment } from '../src/models/TriageAssessment.js';
import { ClinicalRecord } from '../src/models/ClinicalRecord.js';
import { HomeVisit } from '../src/models/HomeVisit.js';
import { FollowUp } from '../src/models/FollowUp.js';

async function main() {
  await connectDatabase();

  try {
    const emails = [
      'doctor@arovia.demo', 'worker@arovia.demo',
      'nurse@arovia.demo', 'reception@arovia.demo',
      'patient@arovia.demo', 'raunak@arovia.demo',
      'kanika@arovia.demo', 'navya@arovia.demo',
      'pari@arovia.demo', 'nikita@arovia.demo',
      'divyansh@arovia.demo', 'alok@arovia.demo',
      'ramesh.patil@arovia.demo',
      'sunita.jadhav@arovia.demo',
      'vikram.shinde@arovia.demo'
    ];

    const users = {};
    for (const email of emails) {
      users[email] = await User.findOne({ email });
    }

    const phc = await Facility.findOne({ code: 'AROVIA-PHC-01' });
    const district = await Facility.findOne({ code: 'AROVIA-DH-01' });

    if (!phc || !district) {
      throw new Error('Run node scripts/seed_demo.js first.');
    }

    const allPatients = await Patient.find({});
    const staff = [
      users['doctor@arovia.demo'],
      users['pari@arovia.demo'],
      users['nikita@arovia.demo']
    ].filter(Boolean);

    const workers = [
      users['worker@arovia.demo'],
      users['divyansh@arovia.demo'],
      users['alok@arovia.demo'],
      users['nurse@arovia.demo']
    ].filter(Boolean);

    if (!allPatients.length || !staff.length || !workers.length) {
      throw new Error('Demo patients or staff missing. Run the main seed first.');
    }

    const mark = '[SYNTHETIC DEMO ONLY — NOT REAL PATIENT DATA]';
    let added = 0;

    // Stable dates and identifiers make reruns avoid duplicate records.
    const at = (offset, hour = 10) =>
      new Date(Date.UTC(2026, 9, 23 + offset, hour, 0, 0));

    // Appointments
    const appointmentRows = [
      [0, 0, 2, 'CONFIRMED', 'Routine follow-up'],
      [1, 1, 4, 'SCHEDULED', 'Review sample reports'],
      [2, 2, -2, 'COMPLETED', 'Previous care review'],
      [3, 0, 1, 'CHECKED_IN', 'Vitals review'],
      [4, 1, 6, 'SCHEDULED', 'Preventive-care follow-up'],
      [5, 2, 3, 'CANCELLED', 'Rescheduled consultation'],
      [6, 0, -4, 'COMPLETED', 'Follow-up discussion'],
      [7, 1, 5, 'SCHEDULED', 'Care-plan review']
    ];

    for (let i = 0; i < appointmentRows.length; i++) {
      const [pi, di, day, status, reason] = appointmentRows[i];
      const patient = allPatients[pi % allPatients.length];
      const doctor = staff[di % staff.length];
      const scheduledAt = at(day, 9 + (i % 7));

      if (await Appointment.exists({
        patientId: patient._id,
        doctorUserId: doctor._id,
        scheduledAt
      })) continue;

      await Appointment.create({
        patientId: patient._id,
        doctorUserId: doctor._id,
        facilityId: doctor.facilityId || phc._id,
        bookedByUserId: users['reception@arovia.demo']?._id || doctor._id,
        scheduledAt,
        appointmentType: 'IN_PERSON',
        reason: `${mark} ${reason}`,
        status
      });
      added++;
    }

    // Prescriptions — clinician review required; no treatment instructions.
    const prescriptionRows = [
      [0, 0, 'Blood-pressure review sample', 'Amlodipine'],
      [1, 1, 'Anaemia follow-up sample', 'Iron + Folic Acid'],
      [2, 0, 'Respiratory review sample', 'Salbutamol Inhaler'],
      [3, 2, 'Cardiology review sample', 'Amlodipine'],
      [4, 1, 'Preventive review sample', 'Vitamin D3'],
      [5, 2, 'Clinician review pending', 'Metformin']
    ];

    for (let i = 0; i < prescriptionRows.length; i++) {
      const [pi, di, label, medicineName] = prescriptionRows[i];
      const patient = allPatients[pi % allPatients.length];
      const doctor = staff[di % staff.length];
      const notes = `${mark} ${label}`;

      if (await Prescription.exists({
        patientId: patient._id,
        prescribedByUserId: doctor._id,
        notes
      })) continue;

      await Prescription.create({
        patientId: patient._id,
        facilityId: doctor.facilityId || phc._id,
        prescribedByUserId: doctor._id,
        notes,
        items: [{
          medicineName,
          dosage: 'Clinician to confirm',
          frequency: 'Clinician to confirm',
          durationDays: 0
        }]
      });
      added++;
    }

    // Diagnostic orders
    const diagnosticRows = [
      ['Complete Blood Count', 'ORDERED'],
      ['Blood Glucose Screening', 'IN_PROGRESS'],
      ['Respiratory Assessment', 'ORDERED'],
      ['Blood Pressure Review', 'COMPLETED'],
      ['Preventive Health Panel', 'ORDERED'],
      ['Follow-up Assessment', 'COMPLETED'],
      ['Lipid Profile', 'ORDERED'],
      ['Vitals Review', 'COMPLETED']
    ];

    for (let i = 0; i < diagnosticRows.length; i++) {
      const [label, status] = diagnosticRows[i];
      const patient = allPatients[i % allPatients.length];
      const testName = `DEMO EXPANSION — ${label}`;

      if (await DiagnosticOrder.exists({
        patientId: patient._id,
        testName
      })) continue;

      await DiagnosticOrder.create({
        patientId: patient._id,
        facilityId: phc._id,
        orderedByUserId: staff[i % staff.length]._id,
        testName,
        status,
        resultSummary: status === 'COMPLETED'
          ? `${mark} Synthetic example only; not a real test result.`
          : null,
        resultEnteredByUserId: status === 'COMPLETED'
          ? staff[i % staff.length]._id
          : null,
        completedAt: status === 'COMPLETED' ? at(-1) : null
      });
      added++;
    }

    // Referrals
    const referralRows = [
      ['Diabetes monitoring follow-up', 'ROUTINE', 'PENDING'],
      ['Anaemia review', 'ROUTINE', 'ACCEPTED'],
      ['Respiratory assessment', 'URGENT', 'PENDING'],
      ['Cardiology follow-up', 'URGENT', 'ACCEPTED'],
      ['Preventive-care coordination', 'ROUTINE', 'PENDING'],
      ['Clinical review requested', 'ROUTINE', 'COMPLETED']
    ];

    for (let i = 0; i < referralRows.length; i++) {
      const [label, urgency, status] = referralRows[i];
      const patient = allPatients[i % allPatients.length];
      const reason = `${mark} ${label}`;

      if (await Referral.exists({ patientId: patient._id, reason })) continue;

      const responded = status !== 'PENDING';

      await Referral.create({
        patientId: patient._id,
        referringFacilityId: phc._id,
        referredToFacilityId: district._id,
        referredByUserId: staff[i % staff.length]._id,
        reason,
        urgency,
        status,
        acceptedByUserId: responded
          ? staff[(i + 1) % staff.length]._id
          : null,
        responseNotes: responded ? `${mark} Sample workflow response.` : null,
        respondedAt: responded ? at(-1) : null
      });
      added++;
    }

    // Triage samples — never use these as real medical advice.
    const triageRows = [
      ['ROUTINE', 'Routine symptom review', 'PENDING_REVIEW'],
      ['ROUTINE', 'Fatigue follow-up', 'REVIEWED'],
      ['URGENT', 'Respiratory symptom review', 'PENDING_REVIEW'],
      ['ROUTINE', 'Preventive screening review', 'REVIEWED'],
      ['URGENT', 'Prompt clinician assessment', 'PENDING_REVIEW'],
      ['ROUTINE', 'Medication review requested', 'PENDING_REVIEW']
    ];

    for (let i = 0; i < triageRows.length; i++) {
      const patient = allPatients[i % allPatients.length];
      const [priority, label, status] = triageRows[i];
      const key = `${mark} TRIAGE ${i + 1} — ${label}`;

      if (await TriageAssessment.exists({
        patientId: patient._id,
        aiRationale: key
      })) continue;

      await TriageAssessment.create({
        patientId: patient._id,
        facilityId: phc._id,
        performedByUserId: workers[i % workers.length]._id,
        symptoms: { summary: `${mark} ${label}` },
        vitals: { pulse: 72 + i * 3 },
        aiPriority: priority,
        aiRecommendedPathway:
          'Synthetic example only. Qualified clinician assessment required.',
        aiRationale: key,
        aiProvider: 'demo_rule_based',
        status,
        finalPriority: status === 'REVIEWED' ? priority : null,
        reviewedByUserId: status === 'REVIEWED'
          ? staff[i % staff.length]._id
          : null,
        reviewedAt: status === 'REVIEWED' ? at(-1) : null
      });
      added++;
    }

    // Clinical timeline entries
    for (let i = 0; i < allPatients.length; i++) {
      for (let j = 0; j < 2; j++) {
        const patient = allPatients[i];
        const title = `DEMO TIMELINE ${i + 1}-${j + 1}`;

        if (await ClinicalRecord.exists({ patientId: patient._id, title })) {
          continue;
        }

        await ClinicalRecord.create({
          patientId: patient._id,
          facilityId: phc._id,
          recordedByUserId: staff[(i + j) % staff.length]._id,
          recordType: j === 0 ? 'GENERAL_NOTE' : 'CONSULTATION_NOTE',
          title,
          summary: `${mark} Placeholder for UI testing only.`,
          occurredAt: at(-(i + j + 2))
        });
        added++;
      }
    }

    // Community visits and follow-ups
    for (let i = 0; i < allPatients.length; i++) {
      const patient = allPatients[i];
      const worker = workers[i % workers.length];
      const visitReason = `DEMO COMMUNITY VISIT ${i + 1}`;

      if (!(await HomeVisit.exists({
        patientId: patient._id,
        reason: visitReason
      }))) {
        const scheduledFor = at(i % 5 - 1);
        const status = ['PLANNED', 'COMPLETED', 'MISSED'][i % 3];

        await HomeVisit.create({
          patientId: patient._id,
          facilityId: phc._id,
          chwUserId: worker._id,
          reason: `${mark} ${visitReason}`,
          scheduledFor,
          status,
          completedAt: status === 'COMPLETED' ? scheduledFor : null
        });
        added++;
      }

      const followReason = `DEMO CARE FOLLOW-UP ${i + 1}`;

      if (!(await FollowUp.exists({
        patientId: patient._id,
        reason: followReason
      }))) {
        await FollowUp.create({
          patientId: patient._id,
          facilityId: phc._id,
          createdByUserId: worker._id,
          reason: `${mark} ${followReason}`,
          dueDate: at(i % 10 + 1),
          status: ['SCHEDULED', 'REMINDED', 'COMPLETED', 'MISSED'][i % 4]
        });
        added++;
      }
    }

    console.log(`\nFinal expansion complete. Added ${added} new synthetic records.`);
    for (const [label, Model] of [
      ['Patients', Patient],
      ['Appointments', Appointment],
      ['Prescriptions', Prescription],
      ['Diagnostics', DiagnosticOrder],
      ['Referrals', Referral],
      ['Triage assessments', TriageAssessment],
      ['Clinical records', ClinicalRecord],
      ['Home visits', HomeVisit],
      ['Follow-ups', FollowUp]
    ]) {
      console.log(`${label}: ${await Model.countDocuments()}`);
    }
    console.log('No records were deleted.');
  } finally {
    await disconnectDatabase();
  }
}

main().catch(err => {
  console.error('Final demo expansion failed:', err);
  process.exitCode = 1;
});
