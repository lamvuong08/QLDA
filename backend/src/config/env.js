import dotenv from 'dotenv';
import { createPublicKey } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const backendDirectory = fileURLToPath(new URL('../../', import.meta.url));

export function loadEnv(test = false) {
  dotenv.config({ path: fileURLToPath(new URL(test ? '../../.env.test' : '../../.env', import.meta.url)), quiet: true });
  const schema = z.object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    DB_HOST: z.string().min(1).default('localhost'),
    DB_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
    DB_USER: z.string().min(1), DB_PASSWORD: z.string().default(''), DB_NAME: z.string().min(1),
    DB_SERVER_PUBLIC_KEY_PATH: z.string().trim().optional(),
    JWT_SECRET: z.string().min(32), JWT_EXPIRES_IN: z.string().regex(/^[1-9]\d*(s|m|h|d)$/).default('1h'),
    CORS_ORIGIN: z.string().url().refine(value => {
      const url = URL.parse(value);
      return url?.origin === value && ['http:', 'https:'].includes(url.protocol);
    }).default('http://localhost:5173'),
    FRONTEND_URL: z.string().url().default('http://localhost:5173'),
    RESET_TOKEN_EXPIRES_MINUTES: z.coerce.number().int().min(1).max(60).default(15),
    MAIL_MODE: z.enum(['smtp', 'disabled']).default('disabled'),
    SMTP_HOST: z.string().optional(), SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(1025),
    SMTP_USER: z.string().optional(), SMTP_PASSWORD: z.string().optional(), MAIL_FROM: z.string().optional(),
  });
  const result = schema.safeParse(process.env);
  if (!result.success) throw new Error(`Cấu hình chưa hợp lệ: ${[...new Set(result.error.issues.map(i => i.path.join('.')))].join(', ')}. Xem backend/.env.example.`);
  const v = result.data;
  const db = { host: v.DB_HOST, port: v.DB_PORT, user: v.DB_USER, password: v.DB_PASSWORD, database: v.DB_NAME };
  if (v.DB_SERVER_PUBLIC_KEY_PATH) {
    try {
      const key = createPublicKey(readFileSync(resolve(backendDirectory, v.DB_SERVER_PUBLIC_KEY_PATH)));
      if (key.asymmetricKeyType !== 'rsa') throw new Error('Expected RSA key');
      db.serverPublicKey = key;
    } catch {
      throw new Error('DB_SERVER_PUBLIC_KEY_PATH phải trỏ tới tệp khóa công khai RSA (PEM) của MySQL.');
    }
  }
  if (v.MAIL_MODE === 'smtp' && (!v.SMTP_HOST || !v.MAIL_FROM)) throw new Error('MAIL_MODE=smtp cần SMTP_HOST và MAIL_FROM');
  if (v.NODE_ENV === 'production' && v.MAIL_MODE !== 'smtp') throw new Error('Production cần cấu hình SMTP để khôi phục mật khẩu');
  if (v.NODE_ENV === 'production' && !v.CORS_ORIGIN.startsWith('https://')) throw new Error('Production cần CORS_ORIGIN dùng HTTPS');
  if (v.NODE_ENV === 'production' && !v.FRONTEND_URL.startsWith('https://')) throw new Error('Production cần FRONTEND_URL dùng HTTPS');
  return {
    nodeEnv: v.NODE_ENV, port: v.PORT,
    db,
    jwtSecret: v.JWT_SECRET, jwtExpiresIn: v.JWT_EXPIRES_IN,
    corsOrigin: v.CORS_ORIGIN, frontendUrl: v.FRONTEND_URL,
    resetMinutes: v.RESET_TOKEN_EXPIRES_MINUTES,
    mailMode: v.MAIL_MODE,
    smtp: { host: v.SMTP_HOST, port: v.SMTP_PORT, user: v.SMTP_USER, password: v.SMTP_PASSWORD, from: v.MAIL_FROM },
  };
}
