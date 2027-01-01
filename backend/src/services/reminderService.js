import { MedicineReminder, MedicineReminderLog } from '../models/MedicineReminder.js';
import * as patientService from './patientService.js';
import { NotFoundError } from '../utils/errors.js';

async function ensurePatient(currentUser) {
  return patientService.getMyRecord(currentUser);
}

export async function list(currentUser, { page = 1, pageSize = 20 }) {
  const patient = await ensurePatient(currentUser);
  const query = { patientId: patient._id };
  const skip = (page - 1) * pageSize;
  const [items, total] = await Promise.all([
    MedicineReminder.find(query).sort({ createdAt: -1 }).skip(skip).limit(pageSize),
    MedicineReminder.countDocuments(query),
  ]);
  return { items, total, page, pageSize };
}

export async function create(currentUser, data) {
  const patient = await ensurePatient(currentUser);
  return MedicineReminder.create({ ...data, patientId: patient._id });
}

export async function update(currentUser, reminderId, data) {
  const patient = await ensurePatient(currentUser);
  const reminder = await MedicineReminder.findOne({ _id: reminderId, patientId: patient._id });
  if (!reminder) throw new NotFoundError('Reminder not found.');
  Object.assign(reminder, data);
  await reminder.save();
  return reminder;
}

export async function remove(currentUser, reminderId) {
  const patient = await ensurePatient(currentUser);
  const reminder = await MedicineReminder.findOneAndDelete({ _id: reminderId, patientId: patient._id });
  if (!reminder) throw new NotFoundError('Reminder not found.');
}

export async function todayDoses(currentUser, { page = 1, pageSize = 50 }) {
  const patient = await ensurePatient(currentUser);
  const reminderIds = await MedicineReminder.find({ patientId: patient._id }).distinct('_id');

  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

  const query = { reminderId: { $in: reminderIds }, scheduledFor: { $gte: start, $lt: end } };
  const skip = (page - 1) * pageSize;
  const [items, total] = await Promise.all([
    MedicineReminderLog.find(query).sort({ scheduledFor: 1 }).skip(skip).limit(pageSize),
    MedicineReminderLog.countDocuments(query),
  ]);
  return { items, total, page, pageSize };
}

export async function markDose(currentUser, doseId, status) {
  const patient = await ensurePatient(currentUser);
  const reminderIds = await MedicineReminder.find({ patientId: patient._id }).distinct('_id');
  const dose = await MedicineReminderLog.findOne({ _id: doseId, reminderId: { $in: reminderIds } });
  if (!dose) throw new NotFoundError('Dose not found.');
  dose.status = status;
  dose.firedAt = new Date();
  await dose.save();
  return dose;
}
