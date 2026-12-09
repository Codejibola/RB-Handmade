import { Router } from 'express';
import * as hero from '../controllers/hero.controller.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

router.get('/', hero.list);
router.post('/', requireAdmin, hero.create);
router.put('/:id', requireAdmin, hero.update);
router.delete('/:id', requireAdmin, hero.remove);

export default router;
