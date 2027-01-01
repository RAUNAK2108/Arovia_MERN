import mongoose from 'mongoose';

const { Schema } = mongoose;

export const PRESCRIPTION_STATUSES = ['ACTIVE', 'COMPLETED', 'CANCELLED'];

// Distinct from MedicalDocument/DocumentExtraction (a scanned paper
// prescription read via OCR, pending human verification). This is the
// doctor's own digitally-issued prescription — trusted immediately,
// since a DOCTOR/ADMIN created it directly rather than an AI reading a
// photo. Checkout's "this medicine requires a prescription" gate checks
// for an ACTIVE record here, not against OCR'd documents.
const prescriptionItemSchema = new Schema(
  {
    medicineName: { type: String, required: true },
    dosage: { type: String, default: null },
    frequency: { type: String, default: null },
    durationDays: { type: Number, default: null },
    instructions: { type: String, default: null },
  },
  { _id: false }
);

const prescriptionSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    facilityId: { type: Schema.Types.ObjectId, ref: 'Facility', required: true, index: true },
    prescribedByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    consultationId: { type: Schema.Types.ObjectId, default: null },
    items: { type: [prescriptionItemSchema], required: true },
    notes: { type: String, default: null },
    status: { type: String, enum: PRESCRIPTION_STATUSES, default: 'ACTIVE', index: true },
    issuedAt: { type: Date, default: Date.now },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

prescriptionSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Prescription = mongoose.model('Prescription', prescriptionSchema);
