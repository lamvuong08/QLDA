import { randomBytes } from 'node:crypto';

function formatDate(date) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
}

/**
 * Sinh ma nghiep vu dang <PREFIX><yyyymmdd>-<6 ky tu hex>, vi du DH20261208-A1B2C3.
 * Cot ma co UNIQUE nen neu trung (rat hiem) errorHandler tra 409.
 */
export function generateCode(prefix, now = new Date()) {
  const suffix = randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}${formatDate(now)}-${suffix}`;
}
