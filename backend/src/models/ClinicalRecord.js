import mongoose from 'mongoose';

const { Schema } = mongoose;

export const RECORD_TYPES = ['VITALS', 'TRIAGE_SUMMARY', 'CONSULTATION_NOTE', 'DIAGNOSIS', 'PRESCRIPTION', 'LAB_RESULT', 'DOCUMENT_EXTRACT', 'REFERRAL_NOTE', 'GENERAL_NOTE'];

// A single entry on a patient's longitudinal timeline — the integration
// point other modules (Triage, Documents, Prescriptions, Referrals)
// append to, so the frontend reads one timeline instead of N different
// collections. structuredData is Mixed because its shape genuinely
// varies by recordType (vitals vs. a lab result vs. a free-text note).
const clinicalRecordSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    facilityId: { type: Schema.Types.ObjectId, ref: 'Facility', required: true, index: true },
    recordedByUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    recordType: { type: String, enum: RECORD_TYPES, required: true, index: true },
    title: { type: String, required: true },
    summary: { type: String, default: null },
    structuredData: { type: Schema.Types.Mixed, default: null },
    isAiGenerated: { type: Boolean, default: false },
    aiReviewedByUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    aiReviewedAt: { type: Date, default: null },
    occurredAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

clinicalRecordSchema.index({ patientId: 1, occurredAt: -1 });

clinicalRecordSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const ClinicalRecord = mongoose.model('ClinicalRecord', clinicalRecordSchema);
