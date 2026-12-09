import { Router } from 'express';
import * as uploads from '../controllers/uploads.controller.js';
import { requireAdmin } from '../middleware/auth.js';
import { imageUpload } from '../middleware/upload.js';

const router = Router();

router.post('/', requireAdmin, imageUpload.array('images', 8), uploads.uploaded);

export default router;
