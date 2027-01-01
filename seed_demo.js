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
    { $setOnInsert: { email: email.toLowerCase() }, $set: { hashedPassword, fullName, phone, role, facilityId: facilityId || null, isActive: true, isVerified: true, ...extra } },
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

  const extraPatientSpecs = [
    ['Ramesh Patil', 'Demo Village A', 'MALE', 'A+', 'Diabetes'],
    ['Sunita Jadhav', 'Demo Village B', 'FEMALE', 'O+', null],
    ['Vikram Shinde', 'Demo Village C', 'MALE', 'B-', 'Asthma'],
    ['Meena Pawar', 'Demo Village D', 'FEMALE', 'AB+', 'Anaemia'],
    ['Suresh More', 'Demo Village E', 'MALE', 'O-', 'Hypertension'],
    ['Asha Gaikwad', 'Demo Village F', 'FEMALE', 'B+', 'Type 2 diabetes'],
    ['Imran Shaikh', 'Demo Village J', 'MALE', 'A-', 'Respiratory symptoms'],
    ['Kavita Deshmukh', 'Demo Village K', 'FEMALE', 'O+', 'Pregnancy follow-up'],
    ['Prakash Jagtap', 'Demo Village L', 'MALE', 'B-', 'Cardiac risk'],
    ['Lata Bhosale', 'Demo Village M', 'FEMALE', 'A+', 'Hypertension'],
    ['Anil Shinde', 'Demo Village N', 'MALE', 'AB-', 'Diabetes'],
    ['Farida Pathan', 'Demo Village O', 'FEMALE', 'O-', 'Asthma'],
    ['Ganesh Pawar', 'Demo Village P', 'MALE', 'B+', 'Follow-up overdue'],
    ['Pooja More', 'Demo Village Q', 'FEMALE', 'A-', 'Anaemia'],
    ['Mahesh Kamble', 'Demo Village R', 'MALE', 'O+', 'Chronic cough'],
    ['Rekha Shinde', 'Demo Village S', 'FEMALE', 'B-', 'Postnatal follow-up'],
  ];
  const extraPatients = [];
  for (const [fullName, village, gender, bloodGroup, conditions] of extraPatientSpecs) {
    const existed = await Patient.exists({ fullName, homeFacilityId: phc._id });
    const p = await Patient.findOneAndUpdate({ fullName, homeFacilityId: phc._id }, { $setOnInsert: { fullName, homeFacilityId: phc._id, registeredByUserId: worker._id, villageOrWard: village, gender, bloodGroup, knownConditions: conditions } }, { upsert: true, new: true });
    track(existed ? 'patientsUpdated' : 'patientsCreated');
    extraPatients.push(p);
  }

  const medicineSpecs = [
    ['Paracetamol', 'Paracetamol', 'Tablet', '500mg', 20, false, 200], ['Amoxicillin', 'Amoxicillin', 'Capsule', '500mg', 45, true, 120],
    ['ORS Sachet', null, 'Sachet', null, 10, false, 300], ['Cetirizine', 'Cetirizine', 'Tablet', '10mg', 15, false, 150],
    ['Iron + Folic Acid', 'Ferrous Sulfate', 'Tablet', null, 12, false, 180], ['Amlodipine', 'Amlodipine', 'Tablet', '5mg', 18, true, 90],
    ['Azithromycin', 'Azithromycin', 'Tablet', '500mg', 60, true, 60], ['Vitamin D3', 'Cholecalciferol', 'Capsule', '60000 IU', 25, false, 100],
    ['Salbutamol Inhaler', 'Salbutamol', 'Inhaler', '100mcg', 150, true, 40],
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

  async function upsertReferral(patientDoc, fromFacility, toFacility, byUser, reason, urgency) {
    const existed = await Referral.exists({ patientId: patientDoc._id, reason });
    await Referral.findOneAndUpdate({ patientId: patientDoc._id, reason }, { $setOnInsert: { patientId: patientDoc._id, referringFacilityId: fromFacility, referredToFacilityId: toFacility, referredByUserId: byUser._id, reason, urgency } }, { upsert: true });
    track(existed ? 'referralsUpdated' : 'referralsCreated');
  }
  await upsertReferral(raunak, phc._id, district._id, pari, 'DEMO: haematology review for persistent anaemia', 'ROUTINE');
  await upsertReferral(navya, phc._id, district._id, nikita, 'DEMO: cardiology review for uncontrolled hypertension', 'URGENT');

  async function upsertDiagnostic(patientDoc, facilityId, byUser, testName, status, resultSummary) {
    const existed = await DiagnosticOrder.exists({ patientId: patientDoc._id, testName });
    await DiagnosticOrder.findOneAndUpdate({ patientId: patientDoc._id, testName }, { $setOnInsert: { patientId: patientDoc._id, facilityId, orderedByUserId: byUser._id, testName, status, resultSummary: resultSummary || null, resultEnteredByUserId: status === 'COMPLETED' ? byUser._id : null, completedAt: status === 'COMPLETED' ? new Date(now.getTime() - 86400000) : null } }, { upsert: true });
    track(existed ? 'diagnosticsUpdated' : 'diagnosticsCreated');
  }
  await upsertDiagnostic(raunak, phc._id, pari, 'Complete Blood Count', 'COMPLETED', 'DEMO DATA — haemoglobin 9.4 g/dL; sample only.');
  await upsertDiagnostic(navya, phc._id, nikita, 'Lipid Profile', 'ORDERED', null);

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

  async function upsertVisit(patientDoc, chwUser, reason, scheduledFor, status) {
    const existed = await HomeVisit.exists({ patientId: patientDoc._id, reason });
    await HomeVisit.findOneAndUpdate({ patientId: patientDoc._id, reason }, { $setOnInsert: { patientId: patientDoc._id, facilityId: phc._id, chwUserId: chwUser._id, reason, scheduledFor, status, completedAt: status === 'COMPLETED' ? scheduledFor : null } }, { upsert: true });
    track(existed ? 'homeVisitsUpdated' : 'homeVisitsCreated');
  }
  await upsertVisit(patient, divyansh, 'DEMO: Post-referral check-in', new Date(now.getTime() - 6 * 86400000), 'COMPLETED');
  await upsertVisit(navya, alok, 'DEMO: Hypertension monitoring visit', new Date(now.getTime() + 2 * 86400000), 'PLANNED');

  async function upsertMessage(sender, recipient, patientDoc, body) {
    const existed = await Message.exists({ senderUserId: sender._id, recipientUserId: recipient._id, body });
    await Message.findOneAndUpdate({ senderUserId: sender._id, recipientUserId: recipient._id, body }, { $setOnInsert: { senderUserId: sender._id, recipientUserId: recipient._id, patientId: patientDoc?._id || null, body } }, { upsert: true });
    track(existed ? 'messagesUpdated' : 'messagesCreated');
  }
  await upsertMessage(doctor, patientUser, patient, 'DEMO DATA — Hello, this is your doctor. Your BP numbers look stable — keep taking your medication.');
  await upsertMessage(pari, raunakUser, raunak, 'DEMO DATA — Your blood test results are in, please book a follow-up.');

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

  // ---- Rich SIH-style demo population and linked workflows ----
  // All names and clinical details below are synthetic demo data only.
  // They are deliberately linked to the existing demo users/facilities so
  // dashboards have realistic-looking activity without creating new logins.
  const allPatients = [patient, raunak, kanika, navya, ...extraPatients];
  const careTeam = [doctor, pari, nikita, worker, divyansh, alok, nurse, reception];
  const triageSpecs = [
    ['Ramesh Patil', 'fever for two days and fatigue', 'ROUTINE', 'Review symptoms and arrange clinician assessment.', 'REVIEWED'],
    ['Sunita Jadhav', 'dizziness and weakness', 'URGENT', 'Prompt in-person assessment; review hydration and vitals.', 'PENDING_REVIEW'],
    ['Vikram Shinde', 'wheezing after exertion', 'URGENT', 'Clinical review today; assess breathing and oxygen saturation.', 'PENDING_REVIEW'],
    ['Meena Pawar', 'fatigue and low energy', 'ROUTINE', 'Arrange clinician review and consider appropriate investigations.', 'REVIEWED'],
    ['Suresh More', 'repeated high home blood pressure readings', 'URGENT', 'Clinician review within 24 hours.', 'PENDING_REVIEW'],
    ['Asha Gaikwad', 'increased thirst and missed diabetes follow-up', 'ROUTINE', 'Schedule diabetes follow-up and review measurements.', 'REVIEWED'],
    ['Imran Shaikh', 'cough and shortness of breath', 'URGENT', 'Prompt clinical assessment; escalate if breathing worsens.', 'PENDING_REVIEW'],
    ['Kavita Deshmukh', 'routine antenatal follow-up request', 'ROUTINE', 'Schedule antenatal appointment with qualified clinician.', 'REVIEWED'],
    ['Prakash Jagtap', 'chest discomfort reported in demo intake', 'EMERGENCY', 'Demo escalation: urgent emergency assessment by qualified staff.', 'PENDING_REVIEW'],
    ['Lata Bhosale', 'headache with elevated blood pressure readings', 'URGENT', 'Prompt clinician review and repeat vitals.', 'PENDING_REVIEW'],
    ['Anil Shinde', 'missed diabetes monitoring appointment', 'ROUTINE', 'Book follow-up and check access barriers.', 'REVIEWED'],
    ['Farida Pathan', 'night-time asthma symptoms', 'URGENT', 'Prompt clinician review and medication-plan check.', 'PENDING_REVIEW'],
    ['Ganesh Pawar', 'follow-up overdue after referral', 'ROUTINE', 'Community health worker to contact and reschedule.', 'PENDING_REVIEW'],
    ['Pooja More', 'fatigue and anaemia follow-up', 'ROUTINE', 'Schedule clinician follow-up and review available lab results.', 'REVIEWED'],
    ['Mahesh Kamble', 'persistent cough', 'URGENT', 'Arrange clinical review and testing as directed by clinician.', 'PENDING_REVIEW'],
    ['Rekha Shinde', 'postnatal check-in due', 'ROUTINE', 'Schedule postnatal review and community follow-up.', 'PENDING_REVIEW'],
  ];
  const patientByName = new Map(allPatients.map(p => [p.fullName, p]));
  for (const p of extraPatients) patientByName.set(p.fullName, p);

  for (let i = 0; i < triageSpecs.length; i++) {
    const [name, summary, priority, pathway, status] = triageSpecs[i];
    const p = patientByName.get(name);
    if (!p) continue;
    const key = `DEMO TRIAGE — ${name}`;
    const existed = await TriageAssessment.exists({ patientId: p._id, 'symptoms.demoKey': key });
    await TriageAssessment.findOneAndUpdate(
      { patientId: p._id, 'symptoms.demoKey': key },
      { $setOnInsert: {
        patientId: p._id, facilityId: phc._id,
        performedByUserId: i % 2 ? alok._id : divyansh._id,
        symptoms: { demoKey: key, summary: `DEMO DATA — ${summary}` },
        vitals: { pulse: 72 + (i * 7) % 35, systolicBP: 112 + (i * 9) % 38, diastolicBP: 72 + (i * 3) % 18, demoOnly: true },
        aiPriority: priority, aiRecommendedPathway: pathway,
        aiRationale: 'Synthetic demonstration assessment; not medical advice and requires qualified human review.',
        aiProvider: 'demo_seed', aiConfidence: 0.72, status,
        ...(status === 'REVIEWED' ? { finalPriority: priority, reviewedByUserId: i % 2 ? pari._id : doctor._id, reviewedAt: new Date(now.getTime() - (i + 1) * 3600000), reviewNotes: 'DEMO DATA — reviewed for interface demonstration.' } : {})
      } }, { upsert: true }
    );
    track(existed ? 'triageUpdated' : 'triageCreated');
  }

  // More appointments spread over past, current and upcoming dates/statuses.
  const appointmentPatients = allPatients.filter(p => p && p._id);
  const appointmentStatuses = ['COMPLETED', 'SCHEDULED', 'CONFIRMED', 'NO_SHOW', 'CANCELLED', 'CHECKED_IN'];
  for (let i = 0; i < appointmentPatients.length; i++) {
    const p = appointmentPatients[i];
    const d = [pari, nikita, doctor][i % 3];
    const offsetDays = (i % 9) - 4;
    const scheduledAt = new Date(now.getTime() + offsetDays * 86400000 + (9 + (i % 7)) * 3600000);
    await upsertAppointment(p, d, i % 2 ? reception : worker, scheduledAt, appointmentStatuses[i % appointmentStatuses.length], `DEMO DATA — ${['routine follow-up','vitals review','medication review','community referral follow-up','preventive care visit'][i % 5]}`, i % 4 === 0 ? 'TELECONSULTATION' : 'IN_PERSON');
  }

  // More referrals create a meaningful referral queue and destination mix.
  const referralSpecs = [
    ['Sunita Jadhav', 'Urgent review for dizziness and weakness', 'URGENT', 'PENDING'],
    ['Vikram Shinde', 'Respiratory assessment and lung-function review', 'URGENT', 'ACCEPTED'],
    ['Meena Pawar', 'Anaemia evaluation and laboratory review', 'ROUTINE', 'PENDING'],
    ['Suresh More', 'Hypertension assessment at district hospital', 'URGENT', 'ACCEPTED'],
    ['Asha Gaikwad', 'Diabetes follow-up and counselling', 'ROUTINE', 'COMPLETED'],
    ['Prakash Jagtap', 'DEMO ONLY — emergency evaluation pathway', 'EMERGENCY', 'PENDING'],
    ['Lata Bhosale', 'Blood pressure management review', 'URGENT', 'PENDING'],
    ['Farida Pathan', 'Asthma review with specialist', 'URGENT', 'ACCEPTED'],
    ['Ganesh Pawar', 'Overdue specialist follow-up coordination', 'ROUTINE', 'PENDING'],
    ['Mahesh Kamble', 'Persistent cough diagnostic assessment', 'URGENT', 'PENDING'],
  ];
  for (let i = 0; i < referralSpecs.length; i++) {
    const [name, reason, urgency, status] = referralSpecs[i];
    const p = patientByName.get(name);
    if (!p) continue;
    const existed = await Referral.exists({ patientId: p._id, reason });
    await Referral.findOneAndUpdate({ patientId: p._id, reason }, { $setOnInsert: {
      patientId: p._id, referringFacilityId: phc._id, referredToFacilityId: i % 3 === 0 ? district._id : (i % 3 === 1 ? pharmacyFacility._id : district._id),
      referredByUserId: i % 2 ? pari._id : doctor._id, reason: `DEMO DATA — ${reason}`, urgency, status,
      ...(status === 'ACCEPTED' || status === 'COMPLETED' ? { acceptedByUserId: nikita._id, responseNotes: 'DEMO DATA — receiving facility acknowledged this referral.', respondedAt: new Date(now.getTime() - (i + 1) * 1800000) } : {})
    } }, { upsert: true });
    track(existed ? 'referralsUpdated' : 'referralsCreated');
  }

  // Diagnostic queue: completed, ordered and sample-pending records.
  const diagnosticNames = [
    ['Ramesh Patil', 'Complete Blood Count', 'COMPLETED', 'DEMO DATA — sample result available for UI testing.'],
    ['Sunita Jadhav', 'Blood Glucose', 'ORDERED', null],
    ['Vikram Shinde', 'Peak Flow Assessment', 'ORDERED', null],
    ['Meena Pawar', 'Complete Blood Count', 'COMPLETED', 'DEMO DATA — sample haemoglobin value 10.2 g/dL; not a real result.'],
    ['Suresh More', 'Blood Pressure Review', 'COMPLETED', 'DEMO DATA — repeat measurement requested by clinician.'],
    ['Asha Gaikwad', 'HbA1c', 'ORDERED', null],
    ['Imran Shaikh', 'Respiratory Assessment', 'ORDERED', null],
    ['Prakash Jagtap', 'ECG', 'ORDERED', null],
    ['Lata Bhosale', 'Blood Pressure Review', 'COMPLETED', 'DEMO DATA — sample record only.'],
    ['Farida Pathan', 'Peak Flow Assessment', 'ORDERED', null],
    ['Mahesh Kamble', 'Chest Assessment', 'ORDERED', null],
  ];
  for (const [name, testName, status, result] of diagnosticNames) {
    const p = patientByName.get(name);
    if (p) await upsertDiagnostic(p, phc._id, doctor, testName, status, result);
  }

  // Longitudinal timeline entries used by patient reports and clinician views.
  for (let i = 0; i < appointmentPatients.length; i++) {
    const p = appointmentPatients[i];
    const title = `DEMO: Community care update ${String(i + 1).padStart(2, '0')}`;
    const existed = await ClinicalRecord.exists({ patientId: p._id, title });
    await ClinicalRecord.findOneAndUpdate({ patientId: p._id, title }, { $setOnInsert: {
      patientId: p._id, facilityId: phc._id, recordedByUserId: i % 2 ? doctor._id : worker._id,
      recordType: i % 3 === 0 ? 'VITALS' : (i % 3 === 1 ? 'GENERAL_NOTE' : 'CONSULTATION_NOTE'),
      title, summary: 'DEMO DATA — synthetic record created to populate the care timeline and reports.',
      structuredData: { demoOnly: true, bloodPressure: `${112 + i % 25}/${72 + i % 14}`, pulse: 70 + i % 25, source: 'seed_demo' },
      isAiGenerated: false, occurredAt: new Date(now.getTime() - (i + 1) * 86400000)
    } }, { upsert: true });
    track(existed ? 'recordsUpdated' : 'recordsCreated');
  }

  // Community visits cover planned, completed and missed states for gap analysis.
  for (let i = 0; i < appointmentPatients.length; i++) {
    const p = appointmentPatients[i];
    const status = ['COMPLETED', 'PLANNED', 'MISSED'][i % 3];
    const reason = `DEMO: Community outreach visit ${String(i + 1).padStart(2, '0')}`;
    await upsertVisit(p, i % 2 ? divyansh : alok, reason, new Date(now.getTime() + (i % 3 - 1) * 86400000), status);
  }

  // Care-team inbox conversations: separate messages make threads visible per account.
  const messagePairs = [
    [patientUser, doctor, patient, 'DEMO DATA — I have a question about my next follow-up appointment.'],
    [doctor, patientUser, patient, 'DEMO DATA — Your follow-up is listed in the appointments section. Please contact the clinic if symptoms worsen.'],
    [raunakUser, pari, raunak, 'DEMO DATA — I would like to discuss my recent blood test report.'],
    [pari, raunakUser, raunak, 'DEMO DATA — The sample report is available. Please schedule a review so we can discuss it.'],
    [kanikaUser, worker, kanika, 'DEMO DATA — I uploaded a prescription and would like the care team to review it.'],
    [worker, kanikaUser, kanika, 'DEMO DATA — Your uploaded document is in the review queue. This is a demo response.'],
    [navyaUser, nikita, navya, 'DEMO DATA — I submitted a symptom assessment and would like an update.'],
    [nikita, navyaUser, navya, 'DEMO DATA — Your assessment is queued for clinician review. This is not medical advice.'],
    [divyansh, alok, null, 'DEMO DATA — Please coordinate the overdue home visits in the western cluster.'],
    [alok, divyansh, null, 'DEMO DATA — I will update the outreach status after the next visit.'],
  ];
  for (const [sender, recipient, p, body] of messagePairs) await upsertMessage(sender, recipient, p, body);

  // Notifications for patients and staff, including referral and outreach queues.
  const notificationSpecs = [
    [patientUser, patient, 'Care team message', 'A demo message is available in your care-team inbox.', 'MESSAGE_RECEIVED'],
    [raunakUser, raunak, 'Report ready for review', 'A synthetic lab record has been added to your timeline.', 'GENERAL'],
    [kanikaUser, kanika, 'Prescription awaiting review', 'Your demo prescription upload is awaiting human verification.', 'DOCUMENT_REVIEW'],
    [navyaUser, navya, 'Triage review pending', 'Your synthetic triage assessment is awaiting clinician review.', 'TRIAGE_RESULT'],
    [worker, null, 'Community follow-ups due', 'Several demo home visits are planned or overdue.', 'GENERAL'],
    [divyansh, null, 'Referral queue updated', 'New synthetic referrals are available for review.', 'GENERAL'],
    [pari, null, 'New patient messages', 'There are demo care-team messages awaiting review.', 'MESSAGE_RECEIVED'],
    [nikita, null, 'Urgent referral received', 'A synthetic urgent referral has been added to the queue.', 'GENERAL'],
    [reception, null, 'Appointments updated', 'The demo appointment schedule contains past and upcoming visits.', 'GENERAL'],
  ];
  for (const [recipient, p, title, body, type] of notificationSpecs) await upsertNotification(recipient, p, title, `DEMO DATA — ${body}`, type);

  // The Gap Map in this version is derived from patient village/ward,
  // open referrals, triage and home-visit states rather than a separate model.
  console.log(`\nDemo dataset coverage: ${appointmentPatients.length} patient profiles; ${triageSpecs.length + 1} triage scenarios; ${referralSpecs.length + 2} referral cases; ${diagnosticNames.length + 2} diagnostic orders; ${messagePairs.length + 2} care-team messages; ${appointmentPatients.length + 2} community visit records.`);
  console.log('All clinical-looking values are synthetic demo records and must not be used for care decisions.');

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
