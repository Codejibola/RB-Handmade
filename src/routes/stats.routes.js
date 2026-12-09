import { Router } from 'express';
import * as stats from '../controllers/stats.controller.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAdmin, stats.dashboard);

export default router;
