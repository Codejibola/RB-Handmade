import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as requests from '../controllers/customRequests.controller.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

const submitLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests from this connection. Please try again later.' },
});

router.post('/', submitLimiter, requests.create);
router.get('/', requireAdmin, requests.list);
router.patch('/:id', requireAdmin, requests.update);
router.delete('/:id', requireAdmin, requests.remove);

export default router;
