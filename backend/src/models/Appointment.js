import mongoose from 'mongoose';

const { Schema } = mongoose;

export const APPOINTMENT_STATUSES = ['SCHEDULED', 'CONFIRMED', 'CHECKED_IN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW'];
export const APPOINTMENT_TYPES = ['IN_PERSON', 'TELECONSULTATION'];

// Statuses that no longer occupy a doctor's slot, so they're excluded
// from the double-booking conflict check — same list as the original
// Python backend's NON_BLOCKING_STATUSES.
export const NON_BLOCKING_STATUSES = ['CANCELLED', 'NO_SHOW'];
export const TERMINAL_STATUSES = ['COMPLETED', 'CANCELLED', 'NO_SHOW'];

const appointmentSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    facilityId: { type: Schema.Types.ObjectId, ref: 'Facility', required: true, index: true },
    doctorUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    bookedByUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null }, // staff member who booked on a patient's behalf, if any
    scheduledAt: { type: Date, required: true, index: true },
    appointmentType: { type: String, enum: APPOINTMENT_TYPES, default: 'IN_PERSON' },
    reason: { type: String, default: null },
    status: { type: String, enum: APPOINTMENT_STATUSES, default: 'SCHEDULED', index: true },
  },
  { timestamps: true }
);

appointmentSchema.index({ facilityId: 1, scheduledAt: 1 });
appointmentSchema.index({ doctorUserId: 1, scheduledAt: 1 });

appointmentSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Appointment = mongoose.model('Appointment', appointmentSchema);
