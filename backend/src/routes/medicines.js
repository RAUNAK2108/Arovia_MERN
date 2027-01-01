import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import * as medicineCatalogService from '../services/medicineCatalogService.js';

const router = Router();

router.get('/medicine_catalog', asyncHandler(async (req, res) => {
  const { page, pageSize, q, form, inStock } = req.query;
  const result = await medicineCatalogService.listMedicines({
    page: Number(page) || 1, pageSize: Number(pageSize) || 20, q, form, inStock: inStock === 'true' || inStock === true,
  });
  res.json(result);
}));

router.get('/medicine_catalog/:medicineId', asyncHandler(async (req, res) => {
  const medicine = await medicineCatalogService.getMedicine(req.params.medicineId);
  res.json(medicine);
}));

router.get('/pharmacies', asyncHandler(async (req, res) => {
  const { page, pageSize, district } = req.query;
  const result = await medicineCatalogService.listPharmacies({ page: Number(page) || 1, pageSize: Number(pageSize) || 20, district });
  res.json(result);
}));

export default router;
