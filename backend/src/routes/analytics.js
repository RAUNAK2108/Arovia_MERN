import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import { authenticate } from '../middleware/auth.js';
import * as gapAnalysisService from '../services/gapAnalysisService.js';
import * as carePathwayService from '../services/carePathwayService.js';

const router = Router();

router.get('/gap-analysis/villages', authenticate, asyncHandler(async (req, res) => {
  res.json(await gapAnalysisService.villageSummary(req.user));
}));

router.get('/care-pathway/patients/:patientId', authenticate, asyncHandler(async (req, res) => {
  res.json(await carePathwayService.getPathway(req.params.patientId, req.user));
}));

export default router;
