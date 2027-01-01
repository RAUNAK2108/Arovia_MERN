import mongoose from 'mongoose';

const { Schema } = mongoose;

const PATIENT_STATUSES = ['ACTIVE', 'INACTIVE'];

const patientSchema = new Schema(
  {
    // Nullable + sparse-unique: a health worker can register a patient
    // in person before that patient ever creates a Arovia account (the
    // rural registration flow), so this isn't always set. Sparse index
    // means multiple null values are allowed without violating uniqueness.
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null, unique: true, sparse: true },
    homeFacilityId: { type: Schema.Types.ObjectId, ref: 'Facility', required: true, index: true },
    registeredByUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    fullName: { type: String, required: true, trim: true },
    dateOfBirth: { type: Date, default: null },
    phone: { type: String, default: null },
    address: { type: String, default: null },
    villageOrWard: { type: String, default: null },
    gender: { type: String, default: null },
    bloodGroup: { type: String, default: null },
    knownAllergies: { type: String, default: null },
    knownConditions: { type: String, default: null },
    status: { type: String, enum: PATIENT_STATUSES, default: 'ACTIVE', index: true },
  },
  { timestamps: true }
);

patientSchema.index({ fullName: 'text' });

patientSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Patient = mongoose.model('Patient', patientSchema);
export { PATIENT_STATUSES };
