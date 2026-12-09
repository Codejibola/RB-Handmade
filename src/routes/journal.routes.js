import { Router } from 'express';
import * as journal from '../controllers/journal.controller.js';
import { optionalAdmin, requireAdmin } from '../middleware/auth.js';

const router = Router();

router.get('/', optionalAdmin, journal.list);
router.get('/:slug', optionalAdmin, journal.getOne);
router.post('/', requireAdmin, journal.create);
router.put('/:id', requireAdmin, journal.update);
router.delete('/:id', requireAdmin, journal.remove);

export default router;
