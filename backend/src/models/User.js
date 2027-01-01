import mongoose from 'mongoose';
import { ROLE_VALUES } from './roles.js';

const { Schema } = mongoose;

// Design note: facility is a REFERENCE (ObjectId), not embedded. A user's
// facility assignment changes independently of facility data itself, and
// facility documents are read on their own (facility directory, doctor
// listings) — embedding would mean duplicating facility data into every
// user and having to fan out updates. This mirrors the original Postgres
// foreign-key relationship one-for-one.
const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    phone: { type: String, required: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    hashedPassword: { type: String, required: true },
    role: { type: String, enum: ROLE_VALUES, required: true, default: 'PATIENT', index: true },
    facilityId: { type: Schema.Types.ObjectId, ref: 'Facility', default: null, index: true },
    isActive: { type: Boolean, default: true },
    isVerified: { type: Boolean, default: false },
    // DoctorProfile/HealthWorkerProfile fields, embedded rather than a
    // separate collection — strictly 1:1 with the user, always read
    // together with it (e.g. the care-contacts directory), and the
    // original's separate tables existed only because Postgres makes
    // optional-field-bags awkward to bolt onto a shared base table.
    specialization: { type: String, default: null },
    licenseNumber: { type: String, default: null },
    yearsExperience: { type: Number, default: null },
    languages: { type: String, default: null },
    designation: { type: String, default: null },
    coverageArea: { type: String, default: null },
  },
  { timestamps: true }
);

userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    delete ret.hashedPassword;
    return ret;
  },
});

export const User = mongoose.model('User', userSchema);
