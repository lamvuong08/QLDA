import { JOB_KIND, SPA_NAME } from './reminders.constants.js';

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = value => String(value).replace(/[&<>"']/g, char => HTML_ESCAPES[char]);

/** '2026-12-21 09:30:00' (Vietnam local DATETIME) -> '09:30, 21/12/2026'. */
export function formatAppointmentTime(sqlDateTime) {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(String(sqlDateTime));
  return match ? `${match[4]}:${match[5]}, ${match[3]}/${match[2]}/${match[1]}` : String(sqlDateTime);
}
const clock = sqlDateTime => formatAppointmentTime(sqlDateTime).slice(0, 5);

/**
 * Email for one job. `job` carries the appointment as read from MySQL:
 * { kind, customerName, serviceName, staffName, appointmentCode, startAt, endAt }.
 */
export function buildEmail(job) {
  const when = formatAppointmentTime(job.startAt);
  const span = `${clock(job.startAt)} – ${clock(job.endAt)}`;
  const confirmation = job.kind === JOB_KIND.CONFIRMATION;
  const subject = confirmation ? `[${SPA_NAME}] Xác nhận đặt lịch ${job.appointmentCode}` : `[${SPA_NAME}] Nhắc lịch hẹn lúc ${when}`;
  const intro = confirmation
    ? `${SPA_NAME} xác nhận bạn đã đặt lịch dịch vụ "${job.serviceName}" vào lúc ${when}.`
    : `${SPA_NAME} xin nhắc bạn có lịch hẹn dịch vụ "${job.serviceName}" vào lúc ${when}.`;
  const details = [`Mã lịch hẹn: ${job.appointmentCode}`, `Thời gian: ${span}`, `Kỹ thuật viên: ${job.staffName}`, 'Thanh toán: trực tiếp tại Spa'];
  const closing = 'Vui lòng đến đúng giờ. Nếu cần hủy lịch, bạn có thể tự hủy trên website trước giờ hẹn ít nhất 2 giờ hoặc liên hệ nhân viên Spa.';
  const text = [`Xin chào ${job.customerName},`, '', intro, '', ...details, '', closing, '', 'Trân trọng,', SPA_NAME].join('\n');
  const html = [
    `<p>Xin chào <strong>${escapeHtml(job.customerName)}</strong>,</p>`,
    `<p>${escapeHtml(intro)}</p>`,
    `<ul>${details.map(line => `<li>${escapeHtml(line)}</li>`).join('')}</ul>`,
    `<p>${escapeHtml(closing)}</p>`,
    `<p>Trân trọng,<br>${escapeHtml(SPA_NAME)}</p>`,
  ].join('\n');
  return { subject, text, html };
}

export function buildSms(job) {
  const when = formatAppointmentTime(job.startAt);
  return { text: job.kind === JOB_KIND.CONFIRMATION
    ? `${SPA_NAME}: Đã đặt lịch "${job.serviceName}" lúc ${when}, mã ${job.appointmentCode}.`
    : `${SPA_NAME}: Nhắc lịch hẹn "${job.serviceName}" lúc ${when}. Vui lòng đến đúng giờ.` };
}
