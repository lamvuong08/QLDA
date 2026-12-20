/** QLDA-31 (YC04): constants of the reminder worker. Job rows live in `nhaclich` (queued by QLDA-30). */
export const CHANNEL = Object.freeze({ EMAIL: 'EMAIL', SMS: 'SMS' });
export const JOB_STATUS = Object.freeze({ PENDING: 'PENDING', SENT: 'SENT', FAILED: 'FAILED', CANCELLED: 'CANCELLED' });
// `noi_dung` of a job is JSON { kind } written by QLDA-30 when the appointment is booked.
export const JOB_KIND = Object.freeze({ CONFIRMATION: 'BOOKING_CONFIRMATION', REMINDER: 'APPOINTMENT_REMINDER' });
export const SPA_NAME = 'Mộc An Spa';
