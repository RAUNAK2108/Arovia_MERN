import { MedicalDocument, DocumentExtraction } from '../models/MedicalDocument.js';
import { MedicineCatalog } from '../models/MedicineCatalog.js';
import { readFile } from '../storage/local.js';
import { ocrExtract, extractPrescriptionData } from '../services/aiServiceClient.js';

export async function processDocumentJob(job) {
  const { documentId } = job.data;
  const document = await MedicalDocument.findById(documentId);
  if (!document) return; // deleted before the job ran — nothing to do

  document.status = 'OCR_PROCESSING';
  await document.save();

  let ocrResult;
  try {
    const fileBuffer = await readFile(document.storageKey);
    ocrResult = await ocrExtract(fileBuffer, document.originalFilename, document.contentType);
  } catch (err) {
    document.status = 'OCR_FAILED';
    await document.save();
    throw err; // let BullMQ retry per the queue's attempts/backoff config
  }

  let extraction = await DocumentExtraction.findOne({ documentId: document._id });
  if (!extraction) {
    extraction = await DocumentExtraction.create({ documentId: document._id });
  }
  extraction.ocrText = ocrResult.text;
  extraction.ocrProvider = ocrResult.provider;
  extraction.ocrConfidence = ocrResult.confidence;
  await extraction.save();

  document.status = 'EXTRACTION_PROCESSING';
  await document.save();

  try {
    let catalogNames = [];
    if (document.documentType === 'PRESCRIPTION') {
      const catalogDocs = await MedicineCatalog.find({ isActive: true }).select('name genericName');
      catalogNames = catalogDocs.flatMap(m => [m.name, m.genericName].filter(Boolean));
    }
    const extractionResult = await extractPrescriptionData(ocrResult.text, document.documentType, catalogNames);
    extraction.extractedData = extractionResult.data;
    extraction.extractionProvider = extractionResult.provider;
    extraction.extractionConfidence = extractionResult.confidence;
    await extraction.save();

    document.status = 'PENDING_REVIEW';
    await document.save();
  } catch (err) {
    document.status = 'EXTRACTION_FAILED';
    await document.save();
    throw err;
  }
}
