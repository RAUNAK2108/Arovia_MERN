import { Cart } from '../models/Cart.js';
import { MedicineCatalog } from '../models/MedicineCatalog.js';
import { ConflictError, NotFoundError } from '../utils/errors.js';

async function getOrCreateCart(userId) {
  let cart = await Cart.findOne({ userId });
  if (!cart) cart = await Cart.create({ userId, items: [] });
  return cart;
}

// Cart items only store medicineId+quantity — populate live catalog
// data (name, price, stock) at read time so the cart always reflects
// what's actually purchasable right now, not what it was when added.
async function withMedicineDetails(cart) {
  const medicineIds = cart.items.map(i => i.medicineId);
  const medicines = await MedicineCatalog.find({ _id: { $in: medicineIds } });
  const byId = new Map(medicines.map(m => [m._id.toString(), m]));
  const plain = cart.toJSON();
  plain.items = cart.items.map(i => ({
    medicineId: i.medicineId.toString(),
    quantity: i.quantity,
    medicine: byId.get(i.medicineId.toString()) || null,
  }));
  return plain;
}

export async function getCart(userId) {
  const cart = await getOrCreateCart(userId);
  return withMedicineDetails(cart);
}

export async function addItem(userId, { medicineId, quantity }) {
  const medicine = await MedicineCatalog.findById(medicineId);
  if (!medicine || !medicine.isActive) throw new NotFoundError('Medicine not found.');
  if (medicine.stockQuantity < quantity) throw new ConflictError('Insufficient stock.');

  const cart = await getOrCreateCart(userId);
  const existing = cart.items.find(i => String(i.medicineId) === String(medicineId));
  if (existing) {
    existing.quantity = Math.min(100, existing.quantity + quantity);
  } else {
    cart.items.push({ medicineId, quantity });
  }
  await cart.save();
  return withMedicineDetails(cart);
}

export async function removeItem(userId, medicineId) {
  const cart = await getOrCreateCart(userId);
  cart.items = cart.items.filter(i => String(i.medicineId) !== String(medicineId));
  await cart.save();
  return withMedicineDetails(cart);
}

export async function clearCart(userId) {
  await Cart.updateOne({ userId }, { items: [] }, { upsert: true });
}
