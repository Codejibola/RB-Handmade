import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as orders from '../controllers/orders.controller.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

const limiter = (limit) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many attempts. Please wait a few minutes and try again.' },
  });

// customers
router.post('/checkout', limiter(30), orders.checkout);
router.post('/track', limiter(20), orders.track);

// owner
router.get('/', requireAdmin, orders.list);
router.get('/:id', requireAdmin, orders.getOne);
router.patch('/:id', requireAdmin, orders.update);

export default router;
