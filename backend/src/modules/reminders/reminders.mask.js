/** Mask personal data before logging (PF02). */
export function maskEmail(email) {
  const [local = '', domain = ''] = String(email).split('@');
  return `${local.slice(0, 1)}***@${domain}`;
}

export function maskPhone(phone) {
  const value = String(phone);
  return value.length <= 6 ? '***' : `${value.slice(0, 3)}${'*'.repeat(value.length - 6)}${value.slice(-3)}`;
}

export const maskRecipient = (channel, to) => (channel === 'SMS' ? maskPhone(to) : maskEmail(to));
