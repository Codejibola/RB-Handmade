// `npm run admin:reset`: sets the owner login to ADMIN_EMAIL / ADMIN_PASSWORD from .env.
// Use it if the owner forgets the password.
import bcrypt from 'bcryptjs';
import { checkEnv, env } from '../config/env.js';
import { pool } from '../config/db.js';
import * as Auth from '../models/auth.model.js';

checkEnv();
await Auth.replaceAdmin(env.adminEmail.trim().toLowerCase(), await bcrypt.hash(env.adminPassword, 12));
console.log(`Owner login reset. Sign in at /admin with ${env.adminEmail} and the ADMIN_PASSWORD from .env`);
await pool.end();
