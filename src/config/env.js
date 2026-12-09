import 'dotenv/config';

const port = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

export const env = {
  isProd,
  port,
  baseUrl: (process.env.BASE_URL || `http://localhost:${port}`).replace(/\/$/, ''),
  databaseUrl: process.env.DATABASE_URL,
  databaseSsl: String(process.env.DATABASE_SSL).toLowerCase() === 'true',
  jwtSecret: process.env.JWT_SECRET,
  adminEmail: process.env.ADMIN_EMAIL,
  adminPassword: process.env.ADMIN_PASSWORD,
  paystackSecret: process.env.PAYSTACK_SECRET_KEY,
  paystackBaseUrl: (process.env.PAYSTACK_BASE_URL || 'https://api.paystack.co').replace(/\/$/, ''),
  storeName: process.env.STORE_NAME || 'RB Handmade',
  whatsappNumber: process.env.WHATSAPP_NUMBER || '',
  instagramHandle: process.env.INSTAGRAM_HANDLE || 'rbhandmade',
  ownerEmail: process.env.OWNER_EMAIL || '',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  mailFrom: process.env.MAIL_FROM || 'RB Handmade <no-reply@localhost>',
  uploadDir: process.env.UPLOAD_DIR || './uploads',
};

const isPlaceholder = (v) => !v || /REPLACE/i.test(v);

export function checkEnv() {
  const problems = [];
  if (!env.databaseUrl) problems.push('DATABASE_URL is missing');
  if (isPlaceholder(env.jwtSecret)) problems.push('JWT_SECRET is missing or still a placeholder');
  if (isPlaceholder(env.adminEmail) || isPlaceholder(env.adminPassword)) {
    problems.push('ADMIN_EMAIL / ADMIN_PASSWORD are missing or still placeholders');
  }
  if (problems.length) {
    console.error('\nCannot start. Fix these in your .env file:\n - ' + problems.join('\n - ') + '\n');
    process.exit(1);
  }
  if (isPlaceholder(env.paystackSecret)) {
    console.warn('[warn] PAYSTACK_SECRET_KEY is not set. Browsing works, but checkout will fail until you add it.');
  }
  if (env.isProd && env.paystackSecret?.startsWith('sk_test_')) {
    console.warn('[warn] Running in production with a Paystack TEST key. Payments will not be real.');
  }
}
