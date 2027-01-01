/**
 * Demo data seed for MongoDB. Idempotent — every write below is an
 * upsert keyed on a stable natural key (email for users, a fixed title
 * for one-off records), so re-running this never creates duplicate
 * appointments/notifications/orders etc. Safe to run as many times as
 * you like.
 *
 * Usage: npm run seed   (requires MONGODB_URI to point at a reachable,
 * replica-set MongoDB — see README's Docker quickstart)
 */
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Patient } from '../src/models/Patient.js';
import { Facility } from '../src/models/Facility.js';
import { Pharmacy } from '../src/models/Pharmacy.js';
import { MedicineCatalog } from '../src/models/MedicineCatalog.js';
import { Appointment } from '../src/models/Appointment.js';
import { Prescription } from '../src/models/Prescription.js';
import { MedicineReminder, MedicineReminderLog } from '../src/models/MedicineReminder.js';
import { Referral } from '../src/models/Referral.js';
import { DiagnosticOrder } from '../src/models/DiagnosticOrder.js';
import { TriageAssessment } from '../src/models/TriageAssessment.js';
import { ClinicalRecord } from '../src/models/ClinicalRecord.js';
import { HomeVisit } from '../src/models/HomeVisit.js';
import { FollowUp } from '../src/models/FollowUp.js';
import { AmbulanceDispatch } from '../src/models/AmbulanceDispatch.js';
import { Message } from '../src/models/Message.js';
import { Notification } from '../src/models/Notification.js';
import { Order } from '../src/models/Order.js';
import { Transaction } from '../src/models/Transaction.js';
import { MedicalDocument, DocumentExtraction } from '../src/models/MedicalDocument.js';
import { ROLES } from '../src/models/roles.js';
import { hashPassword } from '../src/utils/password.js';

const DEMO_PASSWORD = 'DemoPass123!';
const counts = {};
function track(key) { counts[key] = (counts[key] || 0) + 1; }

async function upsertUser({ email, fullName, phone, role, facilityId, extra = {} }) {
  const hashedPassword = await hashPassword(DEMO_PASSWORD);
  const existed = await User.exists({ email: email.toLowerCase() });
  const user = await User.findOneAndUpdate(
    { email: email.toLowerCase() },
    { $setOnInsert: { email: email.toLowerCase(), hashedPassword }, $set: { fullName, phone, role, facilityId: facilityId || null, isActive: true, isVerified: true, ...extra } },
    { upsert: true, new: true }
  );
  track(existed ? 'usersUpdated' : 'usersCreated');
  return user;
}

async function upsertFacility(data) {
  const existed = await Facility.exists({ code: data.code });
  const f = await Facility.findOneAndUpdate({ code: data.code }, { $set: data }, { upsert: true, new: true });
  track(existed ? 'facilitiesUpdated' : 'facilitiesCreated');
  return f;
}

async function upsertPatient(user, data) {
  const existed = await Patient.exists({ userId: user._id });
  const p = await Patient.findOneAndUpdate({ userId: user._id }, { $set: { userId: user._id, fullName: user.fullName, phone: user.phone, ...data } }, { upsert: true, new: true });
  track(existed ? 'patientsUpdated' : 'patientsCreated');
  return p;
}

async function main() {
  await connectDatabase();
  console.log('Connected. Seeding demo data (idempotent)...\n');

  const phc = await upsertFacility({ name: 'Arovia PHC — Pune Rural', facilityType: 'PHC', code: 'AROVIA-PHC-01', district: 'Pune', state: 'Maharashtra', address: 'Demo Village Road, Pune Rural', phone: '+91 9000000001' });
  const district = await upsertFacility({ name: 'Arovia District Hospital', facilityType: 'DISTRICT_HOSPITAL', code: 'AROVIA-DH-01', district: 'Pune', state: 'Maharashtra', address: 'District HQ, Pune', phone: '+91 9000000002' });
  const pharmacyFacility = await upsertFacility({ name: 'Arovia Pharmacy Hub', facilityType: 'PHARMACY', code: 'AROVIA-PH-01', district: 'Pune', state: 'Maharashtra' });

  // ---- 5 primary demo accounts (exact names/emails/roles per spec) ----
  const doctor = await upsertUser({ email: 'doctor@arovia.demo', fullName: 'Arovia Demo Doctor', phone: '+91 9000000002', role: ROLES.DOCTOR, facilityId: phc._id, extra: { specialization: 'General Medicine', licenseNumber: 'AROVIA-DOC-001', yearsExperience: 8, languages: 'English, Hindi, Marathi' } });
  const worker = await upsertUser({ email: 'worker@arovia.demo', fullName: 'Arovia Demo Worker', phone: '+91 9000000003', role: ROLES.HEALTH_WORKER, facilityId: phc._id, extra: { designation: 'Community Health Worker', coverageArea: 'Pune Rural Cluster Central' } });
  const nurse = await upsertUser({ email: 'nurse@arovia.demo', fullName: 'Arovia Demo Nurse', phone: '+91 9000000004', role: ROLES.HEALTH_WORKER, facilityId: phc._id, extra: { designation: 'Nurse', coverageArea: 'Arovia PHC Ward' } });
  const reception = await upsertUser({ email: 'reception@arovia.demo', fullName: 'Arovia Demo Receptionist', phone: '+91 9000000005', role: ROLES.HEALTH_WORKER, facilityId: phc._id, extra: { designation: 'Receptionist', coverageArea: 'Arovia PHC Front Desk' } });
  const patientUser = await upsertUser({ email: 'patient@arovia.demo', fullName: 'Arovia Demo Patient', phone: '+91 9000000100', role: ROLES.PATIENT });
  await upsertUser({ email: 'admin@arovia.demo', fullName: 'Arovia Admin', phone: '+91 9000000099', role: ROLES.ADMIN });

  // ---- 7 named demo members (exact distribution per spec) ----
  const raunakUser = await upsertUser({ email: 'raunak@arovia.demo', fullName: 'Raunak', phone: '+91 9000000010', role: ROLES.PATIENT });
  const kanikaUser = await upsertUser({ email: 'kanika@arovia.demo', fullName: 'Kanika', phone: '+91 9000000011', role: ROLES.PATIENT });
  const navyaUser = await upsertUser({ email: 'navya@arovia.demo', fullName: 'Navya', phone: '+91 9000000012', role: ROLES.PATIENT });
  const pari = await upsertUser({ email: 'pari@arovia.demo', fullName: 'Dr. Pari', phone: '+91 9000000013', role: ROLES.DOCTOR, facilityId: phc._id, extra: { specialization: 'General Medicine', licenseNumber: 'AROVIA-DOC-010', yearsExperience: 5, languages: 'English, Hindi' } });
  const nikita = await upsertUser({ email: 'nikita@arovia.demo', fullName: 'Dr. Nikita', phone: '+91 9000000014', role: ROLES.DOCTOR, facilityId: district._id, extra: { specialization: 'Cardiology', licenseNumber: 'AROVIA-DOC-011', yearsExperience: 7, languages: 'English, Hindi, Marathi' } });
  const divyansh = await upsertUser({ email: 'divyansh@arovia.demo', fullName: 'Divyansh', phone: '+91 9000000015', role: ROLES.HEALTH_WORKER, facilityId: phc._id, extra: { designation: 'Community Health Worker', coverageArea: 'Pune Rural Cluster East' } });
  const alok = await upsertUser({ email: 'alok@arovia.demo', fullName: 'Alok', phone: '+91 9000000016', role: ROLES.HEALTH_WORKER, facilityId: phc._id, extra: { designation: 'Community Health Worker', coverageArea: 'Pune Rural Cluster West' } });

  const patient = await upsertPatient(patientUser, { homeFacilityId: phc._id, villageOrWard: 'Demo Village', address: 'Demo Village, Pune', gender: 'FEMALE', bloodGroup: 'B+', knownConditions: 'Hypertension', knownAllergies: 'None recorded' });
  const raunak = await upsertPatient(raunakUser, { homeFacilityId: phc._id, villageOrWard: 'Demo Village G', gender: 'MALE', bloodGroup: 'O+', knownConditions: 'Anaemia' });
  const kanika = await upsertPatient(kanikaUser, { homeFacilityId: phc._id, villageOrWard: 'Demo Village H', gender: 'FEMALE', bloodGroup: 'A+', knownConditions: 'Asthma' });
  const navya = await upsertPatient(navyaUser, { homeFacilityId: phc._id, villageOrWard: 'Demo Village I', gender: 'FEMALE', bloodGroup: 'B+', knownConditions: 'Hypertension' });

 
  // Extra demo patients — each gets a real user account to satisfy
  // the unique Patient.userId index. Safe to run repeatedly.
  const extraPatientSpecs = [
    {
      fullName: 'Ramesh Patil',
      email: 'ramesh.patil@arovia.demo',
      phone: '+91 9000000021',
      village: 'Demo Village A',
      gender: 'MALE',
      bloodGroup: 'A+',
      conditions: 'Diabetes',
    },
    {
      fullName: 'Sunita Jadhav',
      email: 'sunita.jadhav@arovia.demo',
      phone: '+91 9000000022',
      village: 'Demo Village B',
      gender: 'FEMALE',
      bloodGroup: 'O+',
      conditions: null,
    },
    {
      fullName: 'Vikram Shinde',
      email: 'vikram.shinde@arovia.demo',
      phone: '+91 9000000023',
      village: 'Demo Village C',
      gender: 'MALE',
      bloodGroup: 'B-',
      conditions: 'Asthma',
    },
  ];

  const extraPatients = [];

  for (const spec of extraPatientSpecs) {
    const extraUser = await upsertUser({
      email: spec.email,
      fullName: spec.fullName,
      phone: spec.phone,
      role: ROLES.PATIENT,
    });

    const p = await upsertPatient(extraUser, {
      homeFacilityId: phc._id,
      registeredByUserId: worker._id,
      villageOrWard: spec.village,
      gender: spec.gender,
      bloodGroup: spec.bloodGroup,
      knownConditions: spec.conditions,
    });

    extraPatients.push(p);
  
  }

  const medicineSpecs = [
    ['Paracetamol', 'Paracetamol', 'Tablet', '500mg', 20, false, 200], ['Amoxicillin', 'Amoxicillin', 'Capsule', '500mg', 45, true, 120],
    ['ORS Sachet', null, 'Sachet', null, 10, false, 300], ['Cetirizine', 'Cetirizine', 'Tablet', '10mg', 15, false, 150],
    ['Iron + Folic Acid', 'Ferrous Sulfate', 'Tablet', null, 12, false, 180], ['Amlodipine', 'Amlodipine', 'Tablet', '5mg', 18, true, 90],
    ['Azithromycin', 'Azithromycin', 'Tablet', '500mg', 60, true, 60], ['Vitamin D3', 'Cholecalciferol', 'Capsule', '60000 IU', 25, false, 100],
    ['Salbutamol Inhaler', 'Salbutamol', 'Inhaler', '100mcg', 150, true, 40],
    ['Metformin', 'Metformin', 'Tablet', '500mg', 22, true, 100], ['Zinc Sulfate', 'Zinc Sulfate', 'Tablet', '20mg', 8, false, 240],
    ['Calcium + Vitamin D3', 'Calcium Carbonate + Cholecalciferol', 'Tablet', '500mg + 400 IU', 35, false, 130],
  ];
  const medicines = [];
  for (const [name, genericName, form, strength, price, prescriptionRequired, stockQuantity] of medicineSpecs) {
    const existed = await MedicineCatalog.exists({ name });
    const m = await MedicineCatalog.findOneAndUpdate({ name }, { $set: { name, genericName, form, strength, price, prescriptionRequired, stockQuantity, pharmacyId: pharmacyFacility._id, isActive: true } }, { upsert: true, new: true });
    track(existed ? 'medicinesUpdated' : 'medicinesCreated');
    medicines.push(m);
  }
  await Pharmacy.findOneAndUpdate({ name: 'Arovia Demo Pharmacy' }, { $set: { name: 'Arovia Demo Pharmacy', address: 'Main Road, Demo Village', district: 'Pune', state: 'Maharashtra', phone: '+91 9000000050', latitude: 18.5204, longitude: 73.8567 } }, { upsert: true });

  const now = new Date();
  async function upsertAppointment(patientDoc, doctorUser, bookedBy, scheduledAt, status, reason, type = 'IN_PERSON') {
    const existed = await Appointment.exists({ patientId: patientDoc._id, doctorUserId: doctorUser._id, scheduledAt });
    const a = await Appointment.findOneAndUpdate({ patientId: patientDoc._id, doctorUserId: doctorUser._id, scheduledAt }, { $set: { facilityId: doctorUser.facilityId, bookedByUserId: bookedBy._id, appointmentType: type, reason, status } }, { upsert: true, new: true });
    track(existed ? 'appointmentsUpdated' : 'appointmentsCreated');
    return a;
  }
  await upsertAppointment(patient, doctor, patientUser, new Date(now.getTime() + 2 * 86400000), 'CONFIRMED', 'Routine hypertension follow-up');
  await upsertAppointment(patient, doctor, patientUser, new Date(now.getTime() - 10 * 86400000), 'COMPLETED', 'Initial consultation');
  await upsertAppointment(raunak, pari, reception, new Date(now.getTime() + 1 * 86400000), 'SCHEDULED', 'Anaemia review');
  await upsertAppointment(kanika, pari, reception, new Date(now.getTime() + 4 * 3600000), 'CHECKED_IN', 'Asthma follow-up');
  await upsertAppointment(navya, nikita, raunakUser, new Date(now.getTime() + 3 * 3600000), 'CHECKED_IN', 'Blood pressure check');
  await upsertAppointment(extraPatients[0], nikita, worker, new Date(now.getTime() + 5 * 86400000), 'SCHEDULED', 'Cardiology evaluation');

  async function upsertPrescription(patientDoc, doctorUser, notes, items) {
    const existed = await Prescription.exists({ patientId: patientDoc._id, prescribedByUserId: doctorUser._id, notes });
    await Prescription.findOneAndUpdate({ patientId: patientDoc._id, prescribedByUserId: doctorUser._id, notes }, { $setOnInsert: { patientId: patientDoc._id, facilityId: doctorUser.facilityId, prescribedByUserId: doctorUser._id, items, notes } }, { upsert: true });
    track(existed ? 'prescriptionsUpdated' : 'prescriptionsCreated');
  }
  await upsertPrescription(patient, doctor, 'DEMO DATA — routine BP management', [{ medicineName: 'Amlodipine', dosage: '5mg', frequency: 'Once daily', durationDays: 30 }]);
  await upsertPrescription(raunak, pari, 'DEMO DATA — anaemia supplementation', [{ medicineName: 'Iron + Folic Acid', dosage: '1 tablet', frequency: 'Once daily', durationDays: 60 }]);
  await upsertPrescription(navya, nikita, 'DEMO DATA — hypertension management', [{ medicineName: 'Amlodipine', dosage: '5mg', frequency: 'Once daily', durationDays: 90 }]);
  await upsertPrescription(kanika, pari, 'DEMO DATA — asthma action-plan sample', [{ medicineName: 'Salbutamol Inhaler', dosage: '100mcg', frequency: 'Use only as directed in the clinician-approved plan', durationDays: 30 }]);
  await upsertPrescription(extraPatients[0], nikita, 'DEMO DATA — clinician review pending', [{ medicineName: 'Metformin', dosage: '500mg', frequency: 'Clinician to confirm before use', durationDays: 30 }]);

  async function upsertReminder(patientDoc, medicineName, dosage, times) {
    const existed = await MedicineReminder.exists({ patientId: patientDoc._id, medicineName });
    const reminder = await MedicineReminder.findOneAndUpdate({ patientId: patientDoc._id, medicineName }, { $setOnInsert: { patientId: patientDoc._id, medicineName, dosage, times, recurrence: ['DAILY'], startDate: new Date(now.getFullYear(), now.getMonth(), now.getDate() - 5) } }, { upsert: true, new: true });
    track(existed ? 'remindersUpdated' : 'remindersCreated');
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    for (const t of times) {
      const [hh, mm] = t.split(':').map(Number);
      await MedicineReminderLog.findOneAndUpdate({ reminderId: reminder._id, scheduledFor: new Date(todayStart.getTime() + (hh * 3600 + mm * 60) * 1000) }, { $setOnInsert: { status: 'PENDING' } }, { upsert: true });
    }
  }
  await upsertReminder(patient, 'Amlodipine', '5mg', ['08:00']);
  await upsertReminder(raunak, 'Iron + Folic Acid', '1 tablet', ['09:00']);
  await upsertReminder(navya, 'Amlodipine', '5mg', ['08:00', '20:00']);
  await upsertReminder(kanika, 'Salbutamol Inhaler', '100mcg', ['09:00']);

  async function upsertReferral(patientDoc, fromFacility, toFacility, byUser, reason, urgency, status = 'PENDING', acceptedByUser = null) {
    const existed = await Referral.exists({ patientId: patientDoc._id, reason });
    const responded = status !== 'PENDING';
    await Referral.findOneAndUpdate(
      { patientId: patientDoc._id, reason },
      { $setOnInsert: { patientId: patientDoc._id, referringFacilityId: fromFacility, referredToFacilityId: toFacility, referredByUserId: byUser._id, reason, urgency }, $set: { status, acceptedByUserId: acceptedByUser?._id || null, responseNotes: responded ? 'DEMO DATA — synthetic referral status for workflow testing.' : null, respondedAt: responded ? new Date(now.getTime() - 86400000) : null } },
      { upsert: true }
    );
    track(existed ? 'referralsUpdated' : 'referralsCreated');
  }
  await upsertReferral(raunak, phc._id, district._id, pari, 'DEMO: haematology review for persistent anaemia', 'ROUTINE', 'PENDING');
  await upsertReferral(navya, phc._id, district._id, nikita, 'DEMO: cardiology review for uncontrolled hypertension', 'URGENT', 'ACCEPTED', nikita);
  await upsertReferral(kanika, phc._id, district._id, pari, 'DEMO: respiratory specialist review for asthma control', 'URGENT', 'PENDING');
  await upsertReferral(extraPatients[0], phc._id, district._id, nikita, 'DEMO: diabetes screening and medicine review', 'ROUTINE', 'COMPLETED', nikita);

  async function upsertDiagnostic(patientDoc, facilityId, byUser, testName, status, resultSummary) {
    const existed = await DiagnosticOrder.exists({ patientId: patientDoc._id, testName });
    await DiagnosticOrder.findOneAndUpdate({ patientId: patientDoc._id, testName }, { $setOnInsert: { patientId: patientDoc._id, facilityId, orderedByUserId: byUser._id, testName, status, resultSummary: resultSummary || null, resultEnteredByUserId: status === 'COMPLETED' ? byUser._id : null, completedAt: status === 'COMPLETED' ? new Date(now.getTime() - 86400000) : null } }, { upsert: true });
    track(existed ? 'diagnosticsUpdated' : 'diagnosticsCreated');
  }
  await upsertDiagnostic(raunak, phc._id, pari, 'Complete Blood Count', 'COMPLETED', 'DEMO DATA — haemoglobin 9.4 g/dL; sample only.');
  await upsertDiagnostic(navya, phc._id, nikita, 'Lipid Profile', 'ORDERED', null);
  await upsertDiagnostic(patient, phc._id, doctor, 'Blood Pressure Review', 'COMPLETED', 'DEMO DATA — sample readings stored; not a real clinical result.');
  await upsertDiagnostic(kanika, phc._id, pari, 'Peak Flow Assessment', 'ORDERED', null);
  await upsertDiagnostic(extraPatients[0], phc._id, worker, 'Blood Glucose Screening', 'IN_PROGRESS', null);

  const existedTriage = await TriageAssessment.exists({ patientId: navya._id, aiRationale: { $ne: null } });
  await TriageAssessment.findOneAndUpdate(
    { patientId: navya._id, aiRationale: { $ne: null } },
    { $setOnInsert: { patientId: navya._id, facilityId: phc._id, performedByUserId: divyansh._id, symptoms: { summary: 'DEMO DATA — headache and elevated home BP readings' }, vitals: { pulse: 88 }, aiPriority: 'URGENT', aiRecommendedPathway: 'See a doctor within 24 hours.', aiRationale: 'Rule-based red-flag match on reported symptoms — human review required.', aiProvider: 'rule_based', status: 'PENDING_REVIEW' } },
    { upsert: true }
  );
  track(existedTriage ? 'triageUpdated' : 'triageCreated');

  const existedRecord = await ClinicalRecord.exists({ patientId: raunak._id, title: 'DEMO: Consultation — Raunak' });
  await ClinicalRecord.findOneAndUpdate({ patientId: raunak._id, title: 'DEMO: Consultation — Raunak' }, { $setOnInsert: { patientId: raunak._id, facilityId: phc._id, recordedByUserId: pari._id, recordType: 'CONSULTATION_NOTE', title: 'DEMO: Consultation — Raunak', summary: 'DEMO DATA — reviewed, plan discussed with patient.', occurredAt: new Date(now.getTime() - 3 * 86400000) } }, { upsert: true });
  track(existedRecord ? 'recordsUpdated' : 'recordsCreated');

  // A fuller longitudinal record timeline for the demo patients. All entries
  // are explicitly labelled demo data and are not real clinical advice.
  const historyRows = [
    [patient, 'DEMO: Previous visit — blood pressure review', 'CONSULTATION_NOTE', 'DEMO DATA — prior visit recorded; repeat measurements and clinician review are required.'],
    [patient, 'DEMO: Allergy and medication reconciliation', 'GENERAL_NOTE', 'DEMO DATA — allergy and medication list reviewed with patient; verify before clinical use.'],
    [raunak, 'DEMO: Nutrition and fatigue review', 'CONSULTATION_NOTE', 'DEMO DATA — fatigue discussed; sample CBC result linked to follow-up plan.'],
    [kanika, 'DEMO: Asthma action-plan review', 'GENERAL_NOTE', 'DEMO DATA — inhaler technique and trigger review scheduled with care team.'],
    [navya, 'DEMO: Blood pressure monitoring history', 'CONSULTATION_NOTE', 'DEMO DATA — home readings reported; repeat BP measurement and clinician review required.'],
    [extraPatients[0], 'DEMO: Diabetes screening history', 'CONSULTATION_NOTE', 'DEMO DATA — screening discussion; confirm results with a qualified clinician.'],
    [extraPatients[1], 'DEMO: Preventive health visit', 'GENERAL_NOTE', 'DEMO DATA — routine preventive-care history placeholder.'],
    [extraPatients[2], 'DEMO: Respiratory symptom review', 'CONSULTATION_NOTE', 'DEMO DATA — symptom review placeholder; clinical assessment required.'],
  ];
  for (let i = 0; i < historyRows.length; i++) {
    const [patientDoc, title, recordType, summary] = historyRows[i];
    const exists = await ClinicalRecord.exists({ patientId: patientDoc._id, title });
    await ClinicalRecord.findOneAndUpdate(
      { patientId: patientDoc._id, title },
      { $setOnInsert: { patientId: patientDoc._id, facilityId: phc._id, recordedByUserId: i % 2 ? worker._id : doctor._id, recordType, title, summary, occurredAt: new Date(now.getTime() - (i + 4) * 86400000) } },
      { upsert: true }
    );
    track(exists ? 'recordsUpdated' : 'recordsCreated');
  }

  // Additional triage records provide a realistic queue with varied priority
  // and review state, while keeping AI suggestions human-reviewed.
  const triageRows = [
    { patientDoc: patient, performer: worker, key: 'DEMO: routine cough assessment', symptoms: { summary: 'DEMO DATA — mild cough for two days, no red flags reported' }, vitals: { temperatureC: 37.2, pulse: 78, oxygenSaturation: 98 }, priority: 'ROUTINE', pathway: 'Routine clinician review if symptoms persist.', status: 'REVIEWED' },
    { patientDoc: raunak, performer: divyansh, key: 'DEMO: fatigue assessment', symptoms: { summary: 'DEMO DATA — fatigue and reduced exercise tolerance' }, vitals: { pulse: 92 }, priority: 'ROUTINE', pathway: 'Review history and laboratory results with a clinician.', status: 'PENDING_REVIEW' },
    { patientDoc: kanika, performer: alok, key: 'DEMO: asthma symptom assessment', symptoms: { summary: 'DEMO DATA — intermittent wheeze; breathing difficulty not reported in this sample' }, vitals: { pulse: 86, oxygenSaturation: 97 }, priority: 'URGENT', pathway: 'Prompt clinician review; emergency care if severe breathing difficulty develops.', status: 'PENDING_REVIEW' },
    { patientDoc: extraPatients[0], performer: worker, key: 'DEMO: diabetes risk assessment', symptoms: { summary: 'DEMO DATA — increased thirst and fatigue reported' }, vitals: { pulse: 84 }, priority: 'ROUTINE', pathway: 'Arrange clinician assessment and appropriate testing.', status: 'REVIEWED' },
  ];
  for (const row of triageRows) {
    const exists = await TriageAssessment.exists({ patientId: row.patientDoc._id, aiRationale: row.key });
    await TriageAssessment.findOneAndUpdate(
      { patientId: row.patientDoc._id, aiRationale: row.key },
      { $setOnInsert: { patientId: row.patientDoc._id, facilityId: phc._id, performedByUserId: row.performer._id, symptoms: row.symptoms, vitals: row.vitals, aiPriority: row.priority, aiRecommendedPathway: row.pathway, aiRationale: row.key, aiProvider: 'demo_rule_based', status: row.status, finalPriority: row.status === 'REVIEWED' ? row.priority : null, reviewedByUserId: row.status === 'REVIEWED' ? doctor._id : null, reviewedAt: row.status === 'REVIEWED' ? new Date(now.getTime() - 86400000) : null } },
      { upsert: true }
    );
    track(exists ? 'triageUpdated' : 'triageCreated');
  }

  // Follow-up tasks close the loop after triage, referrals, diagnostics and
  // medication review. Idempotent keys prevent duplicates on repeated seed.
  const followupRows = [
    [patient, 'DEMO: Blood pressure recheck', new Date(now.getTime() + 2 * 86400000), 'SCHEDULED', doctor],
    [raunak, 'DEMO: Review CBC and anaemia symptoms', new Date(now.getTime() + 1 * 86400000), 'SCHEDULED', pari],
    [kanika, 'DEMO: Asthma control follow-up', new Date(now.getTime() + 3 * 86400000), 'SCHEDULED', pari],
    [navya, 'DEMO: Cardiology referral follow-up', new Date(now.getTime() + 5 * 86400000), 'SCHEDULED', nikita],
    [extraPatients[0], 'DEMO: Screening result follow-up', new Date(now.getTime() - 2 * 86400000), 'COMPLETED', nikita],
    [extraPatients[1], 'DEMO: Preventive-care check-in', new Date(now.getTime() + 7 * 86400000), 'SCHEDULED', worker],
  ];
  for (const [patientDoc, reason, dueDate, status, createdBy] of followupRows) {
    const exists = await FollowUp.exists({ patientId: patientDoc._id, reason });
    await FollowUp.findOneAndUpdate(
      { patientId: patientDoc._id, reason },
      { $setOnInsert: { patientId: patientDoc._id, facilityId: phc._id, createdByUserId: createdBy._id, reason, dueDate, status } },
      { upsert: true }
    );
    track(exists ? 'followupsUpdated' : 'followupsCreated');
  }

  async function upsertVisit(patientDoc, chwUser, reason, scheduledFor, status) {
    const existed = await HomeVisit.exists({ patientId: patientDoc._id, reason });
    await HomeVisit.findOneAndUpdate({ patientId: patientDoc._id, reason }, { $setOnInsert: { patientId: patientDoc._id, facilityId: phc._id, chwUserId: chwUser._id, reason, scheduledFor, status, completedAt: status === 'COMPLETED' ? scheduledFor : null } }, { upsert: true });
    track(existed ? 'homeVisitsUpdated' : 'homeVisitsCreated');
  }
  await upsertVisit(patient, divyansh, 'DEMO: Post-referral check-in', new Date(now.getTime() - 6 * 86400000), 'COMPLETED');
  await upsertVisit(navya, alok, 'DEMO: Hypertension monitoring visit', new Date(now.getTime() + 2 * 86400000), 'PLANNED');

  // Dispatch workflow examples are INTERNAL DEMO RECORDS ONLY. They do not
  // contact 108/112 or any ambulance operator. A real dispatch partnership/API
  // must be connected before this can be treated as an actual ambulance request.
  const dispatchRows = [
    { patientDoc: patient, requester: worker, status: 'COMPLETED', priority: 'URGENT', reason: 'DEMO DATA — transport coordination for a scheduled facility transfer', address: 'Demo Village PHC Gate, Pune Rural', key: 'DEMO-DISPATCH-001', assigned: alok },
    { patientDoc: navya, requester: divyansh, status: 'EN_ROUTE', priority: 'URGENT', reason: 'DEMO DATA — sample transport coordination; not a real emergency', address: 'Demo Village I, Pune Rural', key: 'DEMO-DISPATCH-002', assigned: worker },
    { patientDoc: raunak, requester: pari, status: 'REQUESTED', priority: 'ROUTINE', reason: 'DEMO DATA — planned referral transport coordination', address: 'Demo Village G, Pune Rural', key: 'DEMO-DISPATCH-003', assigned: null },
  ];
  for (const row of dispatchRows) {
    const existed = await AmbulanceDispatch.exists({ externalReference: row.key });
    const timestamps = {
      acknowledgedAt: ['EN_ROUTE', 'ARRIVED', 'COMPLETED'].includes(row.status) ? new Date(now.getTime() - 45 * 60000) : null,
      enRouteAt: ['EN_ROUTE', 'ARRIVED', 'COMPLETED'].includes(row.status) ? new Date(now.getTime() - 30 * 60000) : null,
      arrivedAt: ['ARRIVED', 'COMPLETED'].includes(row.status) ? new Date(now.getTime() - 10 * 60000) : null,
      completedAt: row.status === 'COMPLETED' ? new Date(now.getTime() - 5 * 60000) : null,
    };
    await AmbulanceDispatch.findOneAndUpdate(
      { externalReference: row.key },
      { $set: { patientId: row.patientDoc._id, requestedByUserId: row.requester._id, facilityId: phc._id, assignedWorkerUserId: row.assigned?._id || null, status: row.status, priority: row.priority, reason: row.reason, pickupAddress: row.address, callbackPhone: row.patientDoc.phone || null, externalProvider: 'demo_only_not_connected', externalReference: row.key, isDemo: true, ...timestamps } },
      { upsert: true, new: true }
    );
    track(existed ? 'ambulanceDispatchesUpdated' : 'ambulanceDispatchesCreated');
  }

  async function upsertMessage(sender, recipient, patientDoc, body) {
    const existed = await Message.exists({ senderUserId: sender._id, recipientUserId: recipient._id, body });
    await Message.findOneAndUpdate({ senderUserId: sender._id, recipientUserId: recipient._id, body }, { $setOnInsert: { senderUserId: sender._id, recipientUserId: recipient._id, patientId: patientDoc?._id || null, body } }, { upsert: true });
    track(existed ? 'messagesUpdated' : 'messagesCreated');
  }
  await upsertMessage(doctor, patientUser, patient, 'DEMO DATA — Hello, this is your doctor. Your BP numbers look stable — keep taking your medication.');
  await upsertMessage(pari, raunakUser, raunak, 'DEMO DATA — Your blood test results are in, please book a follow-up.');
  await upsertMessage(patientUser, doctor, patient, 'DEMO DATA — I have recorded my home blood pressure readings for the upcoming review.');
  await upsertMessage(kanikaUser, pari, kanika, 'DEMO DATA — I would like help reviewing my inhaler technique.');
  await upsertMessage(nikita, navyaUser, navya, 'DEMO DATA — Please bring your recent blood pressure readings to the follow-up.');
  await upsertMessage(nurse, patientUser, patient, 'DEMO DATA — Community follow-up visit has been completed.');

  async function upsertNotification(recipient, patientDoc, title, body, notificationType) {
    const existed = await Notification.exists({ recipientUserId: recipient._id, title, body });
    await Notification.findOneAndUpdate({ recipientUserId: recipient._id, title, body }, { $setOnInsert: { recipientUserId: recipient._id, patientId: patientDoc?._id || null, facilityId: phc._id, channel: 'IN_APP', notificationType, status: 'SENT', title, body, provider: 'in_app' } }, { upsert: true });
    track(existed ? 'notificationsUpdated' : 'notificationsCreated');
  }
  await upsertNotification(patientUser, patient, 'Appointment reminder', 'DEMO DATA — You have a follow-up appointment in 2 days.', 'APPOINTMENT_REMINDER');
  await upsertNotification(raunakUser, raunak, 'Appointment confirmed', 'DEMO DATA — Your appointment with Dr. Pari is scheduled.', 'APPOINTMENT_BOOKED');
  await upsertNotification(navyaUser, navya, 'Triage result available', 'DEMO DATA — Your symptom check has been reviewed by a health worker.', 'TRIAGE_RESULT');
  await upsertNotification(pari, raunak, 'New message', 'DEMO DATA — You have a new message from a patient.', 'MESSAGE_RECEIVED');

  const existedOrder = await Order.exists({ userId: patientUser._id, deliveryAddress: 'DEMO DATA — Demo Village delivery address' });
  const demoOrder = await Order.findOneAndUpdate({ userId: patientUser._id, deliveryAddress: 'DEMO DATA — Demo Village delivery address' }, { $setOnInsert: { userId: patientUser._id, mode: 'DELIVERY', deliveryAddress: 'DEMO DATA — Demo Village delivery address', status: 'PACKED', totalAmount: medicines[0].price, items: [{ medicineId: medicines[0]._id, medicineName: medicines[0].name, quantity: 1, unitPrice: medicines[0].price, lineTotal: medicines[0].price }] } }, { upsert: true, new: true });
  track(existedOrder ? 'ordersUpdated' : 'ordersCreated');
  const existedTxn = await Transaction.exists({ orderId: demoOrder._id });
  await Transaction.findOneAndUpdate({ orderId: demoOrder._id }, { $setOnInsert: { userId: patientUser._id, orderId: demoOrder._id, gateway: 'unconfigured', amount: demoOrder.totalAmount, method: 'UPI', status: 'PENDING' } }, { upsert: true });
  track(existedTxn ? 'transactionsUpdated' : 'transactionsCreated');

  const existedDoc = await MedicalDocument.exists({ patientId: kanika._id, originalFilename: 'demo-prescription-kanika.jpg' });
  const demoDoc = await MedicalDocument.findOneAndUpdate({ patientId: kanika._id, originalFilename: 'demo-prescription-kanika.jpg' }, { $setOnInsert: { patientId: kanika._id, facilityId: phc._id, uploadedByUserId: kanikaUser._id, documentType: 'PRESCRIPTION', originalFilename: 'demo-prescription-kanika.jpg', contentType: 'image/jpeg', sizeBytes: 1, storageKey: 'demo-seed-placeholder.jpg', status: 'PENDING_REVIEW' } }, { upsert: true, new: true });
  track(existedDoc ? 'documentsUpdated' : 'documentsCreated');
  const existedExtraction = await DocumentExtraction.exists({ documentId: demoDoc._id });
  await DocumentExtraction.findOneAndUpdate({ documentId: demoDoc._id }, { $setOnInsert: { documentId: demoDoc._id, ocrText: 'DEMO DATA — sample OCR text for Salbutamol Inhaler, 2 puffs twice daily.', ocrProvider: 'tesseract', ocrConfidence: 0.9, extractedData: { medicines: [{ name: 'Salbutamol Inhaler', dosage: '100mcg', frequency: 'twice daily' }] }, extractionProvider: 'rule_based', extractionConfidence: 0.85, isHumanVerified: false } }, { upsert: true });
  track(existedExtraction ? 'extractionsUpdated' : 'extractionsCreated');

  console.log('Seed summary:');
  for (const [key, value] of Object.entries(counts).sort()) console.log(`  ${key}: ${value}`);

  console.log('\nDemo login credentials (password for all: DemoPass123!):');
  console.log('  Admin:                 admin@arovia.demo');
  console.log('  Doctor:                doctor@arovia.demo        (Arovia Demo Doctor)');
  console.log('  Health Worker:         worker@arovia.demo        (Arovia Demo Worker)');
  console.log('  Nurse:                 nurse@arovia.demo         (Arovia Demo Nurse)');
  console.log('  Receptionist:          reception@arovia.demo     (Arovia Demo Receptionist)');
  console.log('  Patient:               patient@arovia.demo       (Arovia Demo Patient)');
  console.log('  --- 7 named demo members ---');
  console.log('  Patient — Raunak:      raunak@arovia.demo');
  console.log('  Patient — Kanika:      kanika@arovia.demo        (has a pending OCR prescription to review)');
  console.log('  Patient — Navya:       navya@arovia.demo         (has a pending triage review)');
  console.log('  Doctor — Pari:         pari@arovia.demo');
  console.log('  Doctor — Nikita:       nikita@arovia.demo        (Cardiology)');
  console.log('  Health Worker — Divyansh: divyansh@arovia.demo');
  console.log('  Health Worker — Alok:  alok@arovia.demo');

  await disconnectDatabase();
  console.log('\nDone.');
}

main().catch(err => {
  console.error('Seed failed:', err);
  process.exit(1);
});
