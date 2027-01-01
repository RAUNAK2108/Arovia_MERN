import mongoose from 'mongoose';

const { Schema } = mongoose;

export const TRIAGE_PRIORITIES = ['EMERGENCY', 'URGENT', 'ROUTINE', 'SELF_CARE'];
export const TRIAGE_STATUSES = ['PENDING_REVIEW', 'REVIEWED', 'OVERRIDDEN'];

// AI-assisted priority + recommended pathway. This is decision SUPPORT —
// never treated as final until a human (health worker/doctor) reviews it,
// same human-verification pattern as document extractions.
const triageAssessmentSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    facilityId: { type: Schema.Types.ObjectId, ref: 'Facility', required: true, index: true },
    performedByUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    symptoms: { type: Schema.Types.Mixed, required: true },
    vitals: { type: Schema.Types.Mixed, default: null },
    historySnapshot: { type: Schema.Types.Mixed, default: null },
    aiPriority: { type: String, enum: TRIAGE_PRIORITIES, default: null },
    aiRecommendedPathway: { type: String, default: null },
    aiRationale: { type: String, default: null },
    aiProvider: { type: String, default: null },
    aiConfidence: { type: Number, default: null },
    status: { type: String, enum: TRIAGE_STATUSES, default: 'PENDING_REVIEW', index: true },
    finalPriority: { type: String, enum: TRIAGE_PRIORITIES, default: null },
    reviewedByUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    reviewNotes: { type: String, default: null },
  },
  { timestamps: true }
);

triageAssessmentSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const TriageAssessment = mongoose.model('TriageAssessment', triageAssessmentSchema);
