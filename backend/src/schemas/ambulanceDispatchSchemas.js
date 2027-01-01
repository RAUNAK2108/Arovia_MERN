import { z } from 'zod';
import { objectId } from './common.js';
import { AMBULANCE_DISPATCH_STATUSES, AMBULANCE_PRIORITIES } from '../models/AmbulanceDispatch.js';

export const createAmbulanceDispatchSchema = z.object({
  patientId: objectId('patientId').optional(),
  reason: z.string().trim().min(3).max(1000),
  pickupAddress: z.string().trim().min(3).max(500),
  callbackPhone: z.string().trim().max(32).optional(),
  priority: z.enum(AMBULANCE_PRIORITIES).default('URGENT'),
}).strict();

export const updateAmbulanceDispatchSchema = z.object({
  status: z.enum(AMBULANCE_DISPATCH_STATUSES),
  assignedWorkerUserId: objectId('assignedWorkerUserId').nullable().optional(),
}).strict();
