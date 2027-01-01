import { Router } from 'express';
import multer from 'multer';
import { asyncHandler } from '../middleware/error.js';
import { authenticate } from '../middleware/auth.js';
import { normalizeRequestCase } from '../middleware/caseConversion.js';
import { validateBody } from '../middleware/validate.js';
import { uploadDocumentSchema, verifyExtractionSchema } from '../schemas/documentSchemas.js';
import * as documentService from '../services/documentService.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

export function buildDocumentsRouter(uploadLimiter) {
  const router = Router();

  router.post('/', authenticate, uploadLimiter, upload.single('file'), normalizeRequestCase, validateBody(uploadDocumentSchema), asyncHandler(async (req, res) => {
    const { patientId, facilityId, documentType } = req.body;
    if (!req.file) return res.status(422).json({ detail: 'No file was uploaded.' });
    const document = await documentService.upload(
      { patientId, facilityId, documentType, file: req.file },
      req.user
    );
    res.status(201).json(document);
  }));

  router.get('/patients/:patientId', authenticate, asyncHandler(async (req, res) => {
    const { page, pageSize } = req.query;
    const result = await documentService.listForPatient(
      req.params.patientId,
      { page: Number(page) || 1, pageSize: Number(pageSize) || 20 },
      req.user
    );
    res.json(result);
  }));

  router.get('/:documentId/extraction', authenticate, asyncHandler(async (req, res) => {
    const extraction = await documentService.getExtraction(req.params.documentId, req.user);
    res.json(extraction);
  }));

  router.post('/:documentId/extraction/verify', authenticate, validateBody(verifyExtractionSchema), asyncHandler(async (req, res) => {
    const extraction = await documentService.verifyExtraction(req.params.documentId, req.body.correctedData, req.user);
    res.json(extraction);
  }));

  return router;
}
