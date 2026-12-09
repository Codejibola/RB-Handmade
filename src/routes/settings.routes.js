import { Router } from 'express';
import * as settings from '../controllers/settings.controller.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

router.get('/', settings.getPublic);
router.put('/', requireAdmin, settings.update);

export default router;
