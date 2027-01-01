import { Message } from '../models/Message.js';
import { User } from '../models/User.js';
import { Patient } from '../models/Patient.js';
import { Appointment } from '../models/Appointment.js';
import { ROLES } from '../models/roles.js';
import { ForbiddenError, NotFoundError, ValidationAppError } from '../utils/errors.js';

// Static service-directory entries — intentionally NOT fake user
// accounts, just one-tap-calling info in the demo, matching the
// original's explicit design note.
const SUPPORT_SERVICES = [
  { name: 'Hospital Receptionist', role: 'CARE SERVICE', relationship: 'Front desk & appointment help', phone: '+91 9000000000', canMessage: false },
  { name: 'Nursing Desk', role: 'CARE SERVICE', relationship: 'Nurse support & ward assistance', phone: '+91 9000000011', canMessage: false },
  { name: 'Hospital Support / Peon', role: 'CARE SERVICE', relationship: 'General hospital assistance', phone: '+91 9000000012', canMessage: false },
  { name: 'Ambulance Dispatch', role: 'CARE SERVICE', relationship: 'Emergency transport coordination', phone: '108', canMessage: false },
];

export async function getCareContacts(currentUser) {
  if (currentUser.role === ROLES.PATIENT) {
    const patient = await Patient.findOne({ userId: currentUser._id });
    if (!patient) return [];

    const appointments = await Appointment.find({ patientId: patient._id }).sort({ scheduledAt: -1 });
    const seen = new Set();
    const contacts = [];
    for (const ap of appointments) {
      if (!ap.doctorUserId || seen.has(String(ap.doctorUserId))) continue;
      const doctor = await User.findById(ap.doctorUserId);
      if (!doctor) continue;
      seen.add(String(doctor._id));
      contacts.push({
        id: doctor._id, name: doctor.fullName, role: 'DOCTOR',
        specialty: doctor.specialization || 'General Medicine',
        relationship: !doctor.specialization || doctor.specialization === 'General Medicine' ? 'Personal doctor' : 'Specialist',
        phone: doctor.phone, patientId: patient._id, facilityId: ap.facilityId, appointmentId: ap._id, canMessage: true,
      });
    }
    contacts.sort((a, b) => (a.relationship === 'Personal doctor' ? 0 : 1) - (b.relationship === 'Personal doctor' ? 0 : 1) || a.name.localeCompare(b.name));

    const workers = await User.find({ facilityId: patient.homeFacilityId, role: ROLES.HEALTH_WORKER, isActive: true });
    for (const staff of workers) {
      if (seen.has(String(staff._id))) continue;
      contacts.push({
        id: staff._id, name: staff.fullName, role: 'CARE STAFF',
        relationship: staff.designation || 'Care staff', designation: staff.designation || 'Care staff',
        phone: staff.phone, patientId: patient._id, facilityId: patient.homeFacilityId, canMessage: true,
      });
    }

    for (const svc of SUPPORT_SERVICES) contacts.push({ ...svc, facilityId: patient.homeFacilityId });
    return contacts;
  }

  // Doctor or facility staff: contacts are patients linked via a real
  // appointment — never an arbitrary patient lookup, which would let
  // staff message someone they have no care relationship with.
  const query = currentUser.role === ROLES.DOCTOR ? { doctorUserId: currentUser._id } : { facilityId: currentUser.facilityId };
  const appointments = await Appointment.find(query).sort({ scheduledAt: -1 });
  const seen = new Set();
  const contacts = [];
  for (const ap of appointments) {
    const patient = await Patient.findById(ap.patientId);
    if (!patient || seen.has(String(patient._id))) continue;
    seen.add(String(patient._id));
    contacts.push({
      id: patient.userId, name: patient.fullName, role: 'PATIENT', relationship: 'Patient',
      patientId: patient._id, facilityId: ap.facilityId, appointmentId: ap._id, canMessage: Boolean(patient.userId),
    });
  }
  return contacts;
}

// Messaging is only permitted between two users who share a real
// appointment relationship (or a patient messaging facility staff) —
// enforced by requiring the recipient to appear in the sender's own
// care-contacts list, rather than trusting an arbitrary recipientUserId.
async function assertCanMessage(currentUser, recipientUserId) {
  const contacts = await getCareContacts(currentUser);
  const allowed = contacts.find(c => c.id && String(c.id) === String(recipientUserId) && c.canMessage);
  if (!allowed) throw new ForbiddenError('You can only message people in your connected care contacts.');
}

export async function send({ recipientUserId, patientId, body }, currentUser) {
  if (!recipientUserId || !body) throw new ValidationAppError('recipientUserId and body are required.');
  await assertCanMessage(currentUser, recipientUserId);

  return Message.create({ senderUserId: currentUser._id, recipientUserId, patientId: patientId || null, body });
}

export async function listConversation(otherUserId, currentUser, { page = 1, pageSize = 50 }) {
  const query = {
    $or: [
      { senderUserId: currentUser._id, recipientUserId: otherUserId },
      { senderUserId: otherUserId, recipientUserId: currentUser._id },
    ],
  };
  const skip = (page - 1) * pageSize;
  const [items, total] = await Promise.all([
    Message.find(query).sort({ createdAt: -1 }).skip(skip).limit(pageSize),
    Message.countDocuments(query),
  ]);
  return { items, total, page, pageSize };
}

export async function markRead(messageId, currentUser) {
  const message = await Message.findOne({ _id: messageId, recipientUserId: currentUser._id });
  if (!message) throw new NotFoundError('Message not found.');
  message.isRead = true;
  await message.save();
  return message;
}
