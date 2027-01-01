import { Notification } from '../models/Notification.js';
import { ROLES } from '../models/roles.js';
import { ForbiddenError, NotFoundError, ValidationAppError } from '../utils/errors.js';
import { getCareContacts } from './messageService.js';
import { User } from '../models/User.js';
import { getSmsProvider } from '../communications/providers.js';

// Internal helper other services call directly to raise a notification
// for a system event (appointment booked, cancelled, etc.) — distinct
// from create() below, which is the staff-facing "send a notification"
// endpoint and requires a role check that doesn't apply to system events.
// Not reachable from any client-supplied input: every call site passes
// recipientUserId/patientId/facilityId derived server-side from a record
// the calling service already resolved (e.g. appointmentService notifying
// the patient it just looked up), never from a request body.
export async function dispatch({ recipientUserId, patientId, facilityId, title, body, notificationType }) {
  return Notification.create({ recipientUserId, patientId: patientId || null, facilityId: facilityId || null, title, body, notificationType, status: 'SENT', channel: 'IN_APP', provider: 'in_app' });
}

// Staff-facing "send a notification" endpoint. Previously trusted
// recipientUserId/patientId/facilityId straight from the request body
// with only a role check on the SENDER — nothing verified the sender
// actually had any relationship to the recipient, or that the
// patientId/facilityId on the notification matched reality. That meant
// any doctor/health worker could notify an arbitrary user (spoofing —
// "your test results are abnormal, call us" to a stranger) or stamp a
// notification with a facilityId/patientId that had nothing to do with
// the real recipient (cross-facility information leakage, since other
// code paths — e.g. a facility dashboard or a patient's own notification
// list — trust patientId/facilityId on a Notification as meaningful).
// Fixed by requiring the recipient to appear in the sender's own
// care-contacts list (same relationship check messageService already
// enforces for messaging) and deriving patientId/facilityId from that
// matched relationship server-side, rather than trusting the client's
// values. ADMIN is exempt — same platform-wide-access pattern used for
// patient transfers elsewhere in this file's sibling services.
export async function create(data, currentUser) {
  if (![ROLES.ADMIN, ROLES.FACILITY_ADMIN, ROLES.DOCTOR, ROLES.HEALTH_WORKER].includes(currentUser.role)) {
    throw new ForbiddenError('You are not permitted to send notifications.');
  }
  if (!data.recipientUserId || !data.title || !data.body) {
    throw new ValidationAppError('recipientUserId, title and body are required.');
  }

  let patientId = null;
  let facilityId = null;
  if (currentUser.role !== ROLES.ADMIN) {
    const contacts = await getCareContacts(currentUser);
    const relationship = contacts.find(c => c.id && String(c.id) === String(data.recipientUserId) && c.canMessage);
    if (!relationship) {
      throw new ForbiddenError('You can only send notifications to people in your connected care contacts.');
    }
    // Derived from the verified relationship, never from the request
    // body — a client-supplied patientId/facilityId here would let a
    // legitimately-contactable recipient's notification be mislabeled
    // with someone else's patient/facility, leaking that association to
    // anything that later reads it off the Notification record.
    patientId = relationship.patientId || null;
    facilityId = relationship.facilityId || null;
  } else {
    // ADMIN has no care-contacts list to derive from (platform-wide,
    // not facility-scoped) — fall back to validated client-supplied
    // values so an admin broadcast can still be associated with a
    // patient/facility record, but still through objectId-format
    // validation at the schema layer, never trusted blindly beyond that.
    patientId = data.patientId || null;
    facilityId = data.facilityId || null;
  }

  const channel = data.channel || 'IN_APP';
  let status = 'SENT';
  let provider = 'in_app';
  let body = data.body;
  if (channel === 'SMS') {
    provider = 'twilio';
    status = 'PENDING';
    const recipient = await User.findById(data.recipientUserId).select('phone');
    try {
      if (!recipient?.phone) throw new Error('Recipient has no phone number on their account.');
      const result = await getSmsProvider().send({ to: recipient.phone, body: `${data.title}: ${data.body}` });
      provider = result.provider;
      status = result.status === 'NOT_SENT' || result.status === 'failed' ? 'FAILED' : (['sent', 'delivered'].includes(String(result.status).toLowerCase()) ? 'SENT' : 'PENDING');
      if (result.status === 'NOT_SENT') body = `${data.body} [SMS not sent: ${result.message}]`;
    } catch (error) {
      status = 'FAILED';
      // Keep credentials and provider response bodies out of persisted errors.
      body = `${data.body} [SMS delivery failed: ${error.message}]`;
    }
  } else if (channel !== 'IN_APP') {
    provider = 'unconfigured';
    status = 'FAILED';
  }

  return Notification.create({
    recipientUserId: data.recipientUserId,
    patientId,
    facilityId,
    title: data.title,
    body,
    channel,
    notificationType: data.notificationType,
    status,
    provider,
  });
}

export async function listForCurrentUser(currentUser, { page = 1, pageSize = 20 }) {
  const query = { recipientUserId: currentUser._id };
  const skip = (page - 1) * pageSize;
  const [items, total] = await Promise.all([
    Notification.find(query).sort({ createdAt: -1 }).skip(skip).limit(pageSize),
    Notification.countDocuments(query),
  ]);
  return { items, total, page, pageSize };
}

export async function getForAccess(notificationId, currentUser) {
  const notification = await Notification.findOne({ _id: notificationId, recipientUserId: currentUser._id });
  if (!notification) throw new NotFoundError('Notification not found.');
  return notification;
}
