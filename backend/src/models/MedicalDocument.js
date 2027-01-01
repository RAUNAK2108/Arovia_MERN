import mongoose from 'mongoose';

const { Schema } = mongoose;

export const DOCUMENT_TYPES = ['PRESCRIPTION', 'LAB_REPORT', 'DISCHARGE_SUMMARY', 'REFERRAL_LETTER', 'VACCINATION_RECORD', 'IMAGING_REPORT', 'OTHER'];
export const DOCUMENT_STATUSES = ['UPLOADED', 'OCR_PROCESSING', 'OCR_FAILED', 'EXTRACTION_PROCESSING', 'EXTRACTION_FAILED', 'PENDING_REVIEW', 'REVIEWED'];

const medicalDocumentSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    facilityId: { type: Schema.Types.ObjectId, ref: 'Facility', required: true, index: true },
    uploadedByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    documentType: { type: String, enum: DOCUMENT_TYPES, required: true },
    originalFilename: { type: String, required: true },
    contentType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    storageKey: { type: String, required: true },
    status: { type: String, enum: DOCUMENT_STATUSES, default: 'UPLOADED', index: true },
  },
  { timestamps: true }
);

medicalDocumentSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    delete ret.storageKey; // never expose the raw storage path to clients
    return ret;
  },
});

export const MedicalDocument = mongoose.model('MedicalDocument', medicalDocumentSchema);

// Separate collection from MedicalDocument (1:1) rather than embedding —
// OCR text + extracted data can be sizeable and are read far less often
// than the document's own metadata (list views never need it), and it
// keeps the "trusted vs AI-suggested" boundary structurally explicit.
const documentExtractionSchema = new Schema(
  {
    documentId: { type: Schema.Types.ObjectId, ref: 'MedicalDocument', required: true, unique: true, index: true },
    ocrText: { type: String, default: null },
    ocrProvider: { type: String, default: null },
    ocrConfidence: { type: Number, default: null },
    extractedData: { type: Schema.Types.Mixed, default: null },
    extractionProvider: { type: String, default: null },
    extractionConfidence: { type: Number, default: null },
    // Safety gate: nothing in extractedData is trusted anywhere else in
    // the app until a human confirms it. correctedData holds the
    // reviewer's edits; effective_data (computed at read time in the
    // service) is correctedData if present, else extractedData.
    isHumanVerified: { type: Boolean, default: false },
    verifiedByUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    verifiedAt: { type: Date, default: null },
    correctedData: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

documentExtractionSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const DocumentExtraction = mongoose.model('DocumentExtraction', documentExtractionSchema);
