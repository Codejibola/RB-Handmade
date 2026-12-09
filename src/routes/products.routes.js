import { Router } from 'express';
import * as products from '../controllers/products.controller.js';
import { optionalAdmin, requireAdmin } from '../middleware/auth.js';

const router = Router();

// optionalAdmin lets the owner see hidden products; visitors only see active ones.
router.get('/', optionalAdmin, products.list);
router.get('/:slug', optionalAdmin, products.getOne);
router.post('/', requireAdmin, products.create);
router.put('/:id', requireAdmin, products.update);
router.delete('/:id', requireAdmin, products.remove);

export default router;
