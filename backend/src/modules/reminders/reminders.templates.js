'use strict';

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

/** Định dạng "09:30, 11/12/2026" theo múi giờ của Spa, không phụ thuộc múi giờ máy chủ. */
function formatAppointmentTime(date, timeZone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('vi-VN', {
      timeZone,
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map(({ type, value }) => [type, value]),
  );
  return `${parts.hour}:${parts.minute}, ${parts.day}/${parts.month}/${parts.year}`;
}

/**
 * @param {{ customerName: string, serviceName: string, startTime: Date }} reminder
 * @param {{ spaName: string, timeZone: string }} options
 * @returns {{ subject: string, text: string, html: string }}
 */
function buildEmailContent(reminder, { spaName, timeZone }) {
  const when = formatAppointmentTime(reminder.startTime, timeZone);
  const subject = `[${spaName}] Nhắc lịch hẹn lúc ${when}`;
  const text = [
    `Xin chào ${reminder.customerName},`,
    '',
    `${spaName} xin nhắc bạn có lịch hẹn dịch vụ "${reminder.serviceName}" vào lúc ${when}.`,
    'Vui lòng đến đúng giờ. Nếu cần đổi hoặc hủy lịch, hãy thực hiện trên website hoặc liên hệ nhân viên Spa.',
    '',
    'Trân trọng,',
    spaName,
  ].join('\n');
  const html = [
    `<p>Xin chào <strong>${escapeHtml(reminder.customerName)}</strong>,</p>`,
    `<p>${escapeHtml(spaName)} xin nhắc bạn có lịch hẹn dịch vụ <strong>${escapeHtml(reminder.serviceName)}</strong> vào lúc <strong>${escapeHtml(when)}</strong>.</p>`,
    '<p>Vui lòng đến đúng giờ. Nếu cần đổi hoặc hủy lịch, hãy thực hiện trên website hoặc liên hệ nhân viên Spa.</p>',
    `<p>Trân trọng,<br>${escapeHtml(spaName)}</p>`,
  ].join('\n');

  return { subject, text, html };
}

/**
 * @returns {{ text: string }}
 */
function buildSmsContent(reminder, { spaName, timeZone }) {
  const when = formatAppointmentTime(reminder.startTime, timeZone);
  return {
    text: `${spaName}: Nhắc lịch hẹn "${reminder.serviceName}" lúc ${when}. Vui lòng đến đúng giờ.`,
  };
}

module.exports = { buildEmailContent, buildSmsContent, formatAppointmentTime };
