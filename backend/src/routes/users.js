import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createUserSchema } from '../schemas/userSchemas.js';
import { ROLES } from '../models/roles.js';
import * as userService from '../services/userService.js';

const router = Router();

router.post('/', authenticate, requireRoles(ROLES.ADMIN, ROLES.FACILITY_ADMIN), validateBody(createUserSchema), asyncHandler(async (req, res) => {
  const user = await userService.createByAdmin(req.body, req.user);
  res.status(201).json(user);
}));

router.get('/', authenticate, requireRoles(ROLES.ADMIN, ROLES.FACILITY_ADMIN), asyncHandler(async (req, res) => {
  const { role, facilityId, page, pageSize } = req.query;
  const result = await userService.listUsers(
    { role, facilityId, page: Number(page) || 1, pageSize: Number(pageSize) || 20 },
    req.user
  );
  res.json(result);
}));

export default router;
