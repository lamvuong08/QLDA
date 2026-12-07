'use strict';

/**
 * Che dữ liệu cá nhân trước khi ghi log (PF02: bảo vệ dữ liệu/log).
 */

function maskEmail(email) {
  const [local = '', domain = ''] = String(email).split('@');
  return `${local.slice(0, 1)}***@${domain}`;
}

function maskPhone(phone) {
  const value = String(phone);
  return value.length <= 6 ? '***' : `${value.slice(0, 3)}${'*'.repeat(value.length - 6)}${value.slice(-3)}`;
}

module.exports = { maskEmail, maskPhone };
