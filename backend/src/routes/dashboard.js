import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import { authenticate } from '../middleware/auth.js';
import * as dashboardService from '../services/dashboardService.js';

const router = Router();

router.get('/facilities/:facilityId', authenticate, asyncHandler(async (req, res) => {
  res.json(await dashboardService.facilityOverview(req.params.facilityId, req.user));
}));

export default router;
