import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { pool } from '../config/db.js';
import * as Auth from '../models/auth.model.js';
import * as Settings from '../models/settings.model.js';

const here = path.dirname(fileURLToPath(import.meta.url));

/** Creates tables, default settings and the owner account. Safe to run on every start. */
export async function setupDatabase() {
  await pool.query(fs.readFileSync(path.join(here, 'schema.sql'), 'utf8'));
  await Settings.ensureDefaults();
  if ((await Auth.countAdmins()) === 0) {
    await Auth.createAdmin(env.adminEmail.trim().toLowerCase(), await bcrypt.hash(env.adminPassword, 12));
    console.log(`[setup] Owner account created for ${env.adminEmail}`);
  }
}

// `npm run db:setup`
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { checkEnv } = await import('../config/env.js');
  checkEnv();
  await setupDatabase();
  console.log('[setup] Database is ready.');
  await pool.end();
}
