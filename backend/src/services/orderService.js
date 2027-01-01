import mongoose from 'mongoose';
import { Order } from '../models/Order.js';
import { Cart } from '../models/Cart.js';
import { MedicineCatalog } from '../models/MedicineCatalog.js';
import { Patient } from '../models/Patient.js';
import { Prescription } from '../models/Prescription.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationAppError } from '../utils/errors.js';
import { recordAudit } from './auditService.js';

/**
 * Checkout is the one place in this whole module that genuinely needs a
 * database transaction: it touches the cart, the medicine catalog (stock
 * decrements across potentially several medicines), and creates an
 * order, and all of it must succeed or none of it should — a half-
 * applied checkout (stock decremented but no order created, or vice
 * versa) is a real data-integrity bug, not a cosmetic one.
 *
 * The original Python/Postgres version relied on the request-scoped
 * SQLAlchemy session rolling back on any exception, but did NOT guard
 * against a concurrency race on stock (two simultaneous checkouts could
 * both read sufficient stock before either decremented it, overselling).
 * This version fixes that: each stock decrement is itself an atomic
 * `findOneAndUpdate` with a `stockQuantity >= quantity` guard in the
 * same query, so two concurrent checkouts for the last unit of a
 * medicine can never both succeed.
 *
 * Requires MongoDB running as a replica set (including a local
 * single-node replica set) — multi-document transactions are not
 * available on a standalone mongod. This is a real deployment
 * requirement, not a configuration nicety; see the module README.
 */
export async function checkout(userId, { mode, deliveryAddress, pharmacyId }) {
  if (mode === 'DELIVERY' && !deliveryAddress) throw new ValidationAppError('delivery_address is required for delivery.');
  if (mode === 'PICKUP' && !pharmacyId) throw new ValidationAppError('pharmacy_id is required for pickup.');

  const cart = await Cart.findOne({ userId });
  if (!cart || cart.items.length === 0) throw new ValidationAppError('Cart is empty.');

  const session = await mongoose.startSession();
  let order;
  try {
    await session.withTransaction(async () => {
      let total = 0;
      const orderItems = [];

      for (const cartItem of cart.items) {
        const medicine = await MedicineCatalog.findById(cartItem.medicineId).session(session);
        if (!medicine || !medicine.isActive) throw new NotFoundError('A medicine in your cart is no longer available.');

        if (medicine.prescriptionRequired) {
          const patient = await Patient.findOne({ userId }).session(session);
          const hasActivePrescription = patient && await Prescription.exists({
            patientId: patient._id, status: 'ACTIVE',
          }).session(session);
          if (!hasActivePrescription) {
            throw new ConflictError(`${medicine.name} requires an active prescription.`);
          }
        }

        // Atomic guarded decrement — this single query is what actually
        // prevents overselling under concurrent checkouts, not the
        // read-then-check before it (that's just a fast-path rejection
        // for the common case; this is the real guarantee).
        const updated = await MedicineCatalog.findOneAndUpdate(
          { _id: medicine._id, stockQuantity: { $gte: cartItem.quantity } },
          { $inc: { stockQuantity: -cartItem.quantity } },
          { new: true, session }
        );
        if (!updated) throw new ConflictError(`Insufficient stock for ${medicine.name}.`);

        const lineTotal = medicine.price * cartItem.quantity;
        total += lineTotal;
        orderItems.push({
          medicineId: medicine._id,
          medicineName: medicine.name,
          quantity: cartItem.quantity,
          unitPrice: medicine.price,
          lineTotal,
        });
      }

      const created = await Order.create([{
        userId, mode, deliveryAddress: deliveryAddress || null, pharmacyId: pharmacyId || null,
        status: 'PAYMENT_PENDING', totalAmount: total, items: orderItems,
      }], { session });
      order = created[0];

      await Cart.updateOne({ _id: cart._id }, { items: [] }, { session });
    });
  } finally {
    await session.endSession();
  }

  await recordAudit({
    actorUserId: userId,
    action: 'ORDER_PLACED',
    resourceType: 'order',
    resourceId: order._id.toString(),
    metadata: { totalAmount: order.totalAmount, itemCount: order.items.length },
  });

  return order;
}

export async function listOrders(userId, { page = 1, pageSize = 20 }) {
  const query = { userId };
  const skip = (page - 1) * pageSize;
  const [items, total] = await Promise.all([
    Order.find(query).sort({ createdAt: -1 }).skip(skip).limit(pageSize),
    Order.countDocuments(query),
  ]);
  return { items, total, page, pageSize };
}

export async function getOrder(userId, orderId) {
  const order = await Order.findOne({ _id: orderId, userId });
  if (!order) throw new NotFoundError('Order not found.');
  return order;
}
