import express, { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as payments from '../controllers/payments.controller.js';

const router = Router();

const verifyLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false });

// Where Paystack sends the customer back to. Safe to call repeatedly.
router.get('/verify/:reference', verifyLimiter, payments.verify);

// Paystack's server-to-server notification. Needs the RAW body to check the signature.
router.post('/webhook', express.raw({ type: '*/*', limit: '1mb' }), payments.webhook);

export default router;
