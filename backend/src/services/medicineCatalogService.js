import { MedicineCatalog } from '../models/MedicineCatalog.js';
import { Pharmacy } from '../models/Pharmacy.js';
import { NotFoundError } from '../utils/errors.js';

export async function listMedicines({ page = 1, pageSize = 20, q, form, inStock }) {
  const query = { isActive: true };
  if (q) query.$or = [{ name: new RegExp(q, 'i') }, { genericName: new RegExp(q, 'i') }];
  if (form) query.form = form;
  if (inStock) query.stockQuantity = { $gt: 0 };

  const skip = (page - 1) * pageSize;
  const [items, total] = await Promise.all([
    MedicineCatalog.find(query).sort({ name: 1 }).skip(skip).limit(pageSize),
    MedicineCatalog.countDocuments(query),
  ]);
  return { items, total, page, pageSize };
}

export async function getMedicine(medicineId) {
  const medicine = await MedicineCatalog.findById(medicineId);
  if (!medicine || !medicine.isActive) throw new NotFoundError('Medicine not found.');
  return medicine;
}

export async function listPharmacies({ page = 1, pageSize = 20, district }) {
  const query = { isActive: true };
  if (district) query.district = new RegExp(district, 'i');

  const skip = (page - 1) * pageSize;
  const [items, total] = await Promise.all([
    Pharmacy.find(query).sort({ name: 1 }).skip(skip).limit(pageSize),
    Pharmacy.countDocuments(query),
  ]);
  return { items, total, page, pageSize };
}
