import { Call } from '../models/Call.js';
import { ForbiddenError, NotFoundError, ValidationAppError } from '../utils/errors.js';
import * as patientService from './patientService.js';
import { User } from '../models/User.js';
import { getVoiceProvider } from '../communications/providers.js';
import { env } from '../config/env.js';
import { getCareContacts } from './messageService.js';

export async function initiate({ patientId, calleeUserId }, currentUser) {
  if (!calleeUserId) throw new ValidationAppError('calleeUserId is required.');
  if (patientId) await patientService.getForAccess(patientId, currentUser);
  const contacts = await getCareContacts(currentUser);
  const allowedContact = contacts.find(contact => contact.id && String(contact.id) === String(calleeUserId) && contact.canMessage);
  if (!allowedContact) throw new ForbiddenError('You can only call people in your connected care contacts.');
  const callee = await User.findById(calleeUserId).select('phone fullName');
  if (!callee) throw new NotFoundError('Call recipient not found.');

  const call = await Call.create({ patientId: patientId || null, callerUserId: currentUser._id, calleeUserId });
  if (env.VOICE_PROVIDER === 'twilio') {
    try {
      const result = await getVoiceProvider().call({
        to: callee.phone,
        message: `This is Arovia. You have a call request from your care team. Please open the Arovia app or contact your healthcare provider.`,
      });
      call.provider = result.provider;
      call.providerCallId = result.providerCallId || null;
      call.providerStatus = result.status || null;
      if (result.status === 'NOT_SENT') {
        call.status = 'FAILED';
        call.providerError = result.message || 'Voice provider did not place the call.';
      }
    } catch (error) {
      call.status = 'FAILED';
      call.provider = 'twilio';
      call.providerError = error.message;
    }
  } else {
    call.provider = 'unconfigured';
    call.providerStatus = 'NOT_SENT';
  }
  await call.save();
  return call;
}

export async function getForAccess(callId, currentUser) {
  const call = await Call.findById(callId);
  if (!call) throw new NotFoundError('Call not found.');
  const isParty = [String(call.callerUserId), String(call.calleeUserId)].includes(String(currentUser._id));
  if (!isParty) {
    if (call.patientId) await patientService.getForAccess(call.patientId, currentUser);
    else throw new ForbiddenError('You do not have access to this call.');
  }
  return call;
}

export async function updateStatus(callId, status, currentUser) {
  const call = await getForAccess(callId, currentUser);
  call.status = status;
  if (['COMPLETED', 'MISSED', 'FAILED'].includes(status)) call.endedAt = new Date();
  await call.save();
  return call;
}

export async function listForPatient(patientId, { page = 1, pageSize = 20 }, currentUser) {
  await patientService.getForAccess(patientId, currentUser);
  const query = { patientId };
  const skip = (page - 1) * pageSize;
  const [items, total] = await Promise.all([
    Call.find(query).sort({ createdAt: -1 }).skip(skip).limit(pageSize),
    Call.countDocuments(query),
  ]);
  return { items, total, page, pageSize };
}
