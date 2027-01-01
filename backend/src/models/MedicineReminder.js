import mongoose from 'mongoose';

const { Schema } = mongoose;

export const DOSE_STATUSES = ['PENDING', 'TAKEN', 'SKIPPED', 'MISSED'];

const medicineReminderSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    medicineName: { type: String, required: true },
    dosage: { type: String, default: null },
    times: { type: [String], required: true }, // "HH:MM" strings, e.g. ["08:00", "20:00"]
    recurrence: { type: [String], default: ['DAILY'] },
    startDate: { type: Date, required: true },
    endDate: { type: Date, default: null },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

medicineReminderSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const MedicineReminder = mongoose.model('MedicineReminder', medicineReminderSchema);

const medicineReminderLogSchema = new Schema(
  {
    reminderId: { type: Schema.Types.ObjectId, ref: 'MedicineReminder', required: true, index: true },
    scheduledFor: { type: Date, required: true, index: true },
    status: { type: String, enum: DOSE_STATUSES, default: 'PENDING', index: true },
    firedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Matches the original uq_reminder_scheduled unique constraint — the
// dose-generation job upserts on this pair, so re-running it (e.g. after
// a crash mid-run) never creates duplicate dose rows for the same slot.
medicineReminderLogSchema.index({ reminderId: 1, scheduledFor: 1 }, { unique: true });

medicineReminderLogSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const MedicineReminderLog = mongoose.model('MedicineReminderLog', medicineReminderLogSchema);
