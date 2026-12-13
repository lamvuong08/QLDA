import { createHash, randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { runInTransaction } from '../../config/database.js';
import { AppError, unauthorized } from '../../utils/AppError.js';
import { createAppointmentsRepository } from './appointments.repository.js';
import { fromLocal, fromSql, minute, overlaps, timeZone, toApi, toSql } from './appointment-time.js';

const slotStep = 30 * minute;
const day = 24 * 60 * minute;
const cancellationWindow = 120 * minute;
const busy = error => ['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT'].includes(error?.code);
const missingService = () => new AppError(404, 'NOT_FOUND', 'Không tìm thấy dịch vụ đang kinh doanh');
const missingAppointment = () => new AppError(404, 'NOT_FOUND', 'Không tìm thấy lịch hẹn');
const taken = () => new AppError(409, 'SLOT_UNAVAILABLE', 'Khung giờ không còn trống. Vui lòng chọn giờ khác');
const cancelDenied = () => new AppError(409, 'CANCELLATION_NOT_ALLOWED', 'Không thể tự hủy lịch này. Vui lòng liên hệ Spa');
const past = () => new AppError(400, 'VALIDATION_ERROR', 'Ngày giờ đặt lịch phải ở tương lai');

function cancellationAllowed(row, now) {
  return row.status === 'BOOKED' && row.orderStatus === 'PENDING' && row.packageId === null &&
    !row.hasPayment && row.singleItem && fromSql(row.startAt) - now >= cancellationWindow;
}

function present(row, now) {
  return {
    id: row.id, code: row.code, serviceId: row.serviceId, serviceName: row.serviceName,
    staffName: row.staffName, durationMinutes: row.durationMinutes, price: row.price,
    startAt: toApi(row.startAt), endAt: toApi(row.endAt), status: row.status,
    orderCode: row.orderCode, orderStatus: row.orderStatus,
    paymentStatus: row.hasPayment ? 'PAID' : 'UNPAID',
    cancellationAllowed: Boolean(cancellationAllowed(row, now)),
    cancellationReason: row.cancellationReason,
  };
}

async function lockCustomer(db, customerId) {
  const customer = await db.lockUser(customerId);
  if (!customer?.active) throw unauthorized();
  if (customer.role !== 'CUSTOMER') throw new AppError(403, 'FORBIDDEN', 'Chỉ khách hàng được thực hiện thao tác này');
  return customer;
}

function orderCodeFor(customerId, key) {
  return 'DH-B-' + createHash('sha256').update(customerId + ':' + key.toLowerCase()).digest('base64url');
}

export function createAppointmentsService(pool, clock = Date.now) {
  const read = createAppointmentsRepository(pool);
  async function transact(work) {
    for (let attempt = 0; ; attempt++) {
      try {
        return await runInTransaction(pool, connection => work(createAppointmentsRepository(connection)), { readCommitted: true });
      } catch (error) {
        if (!busy(error)) throw error;
        if (attempt >= 2) throw new AppError(409, 'BOOKING_BUSY', 'Lịch đang được cập nhật. Vui lòng thử lại');
        await delay(10 + Math.floor(Math.random() * 25));
      }
    }
  }

  return {
    async availableSlots(serviceId, date) {
      const dayStart = fromLocal(date);
      if (toSql(clock()).slice(0, 10) > date) throw past();
      const service = await read.service(serviceId);
      if (!service) throw missingService();
      const [shifts, appointments] = await Promise.all([
        read.shifts(date), read.dayAppointments(toSql(dayStart), toSql(dayStart + day)),
      ]);
      const duration = service.durationMinutes * minute;
      const now = clock();
      const occupied = new Map();
      for (const row of appointments) {
        const intervals = occupied.get(row.staffId) ?? [];
        intervals.push([fromSql(row.starts), fromSql(row.ends)]);
        occupied.set(row.staffId, intervals);
      }
      const starts = new Set();
      for (const shift of shifts) {
        const start = fromLocal(date, shift.starts);
        const end = fromLocal(date, shift.ends);
        for (let time = dayStart + Math.ceil((start - dayStart) / slotStep) * slotStep; time + duration <= end; time += slotStep) {
          if (time > now && !(occupied.get(shift.staffId) ?? []).some(([a, b]) => overlaps(time, time + duration, a, b))) starts.add(time);
        }
      }
      return {
        serviceId, date, timeZone, durationMinutes: service.durationMinutes, price: service.price,
        slots: [...starts].sort((a, b) => a - b).map(time => ({
          time: toSql(time).slice(11, 16), startAt: toApi(toSql(time)), endAt: toApi(toSql(time + duration)),
        })),
      };
    },

    async book(customerId, { serviceId, date, time }, key) {
      const begin = fromLocal(date, time + ':00');
      const start = toSql(begin);
      const orderCode = orderCodeFor(customerId, key);
      return transact(async db => {
        const customer = await lockCustomer(db, customerId);
        const existing = await db.byOrderCode(orderCode, customerId);
        if (existing) {
          if (existing.serviceId !== serviceId || existing.startAt !== start) {
            throw new AppError(409, 'IDEMPOTENCY_KEY_CONFLICT', 'Mã yêu cầu đã được dùng cho thông tin đặt lịch khác');
          }
          return { created: false, appointment: present(existing, clock()) };
        }
        if (begin <= clock()) throw past();
        const service = await db.service(serviceId, true);
        if (!service) throw missingService();
        const finish = begin + service.durationMinutes * minute;
        const end = toSql(finish);
        if (!end.startsWith(date + ' ')) throw taken();
        const candidates = [...new Set((await db.shifts(date))
          .filter(shift => shift.starts <= start.slice(11) && shift.ends >= end.slice(11, 19))
          .map(shift => shift.staffId))].sort((a, b) => a - b);
        for (const staffId of candidates) {
          // Customer first, then staff in ascending ID order. All writes use this connection.
          const staff = await db.lockUser(staffId);
          if (staff?.role !== 'STAFF' || !staff.active) continue;
          if (!await db.lockMatchingShift(staffId, date, start.slice(11), end.slice(11, 19))) continue;
          if (await db.lockStaffOverlap(staffId, start, end)) continue;
          if (await db.lockCustomerOverlap(customerId, start, end)) {
            throw new AppError(409, 'CUSTOMER_SCHEDULE_CONFLICT', 'Bạn đã có lịch hẹn giao với khung giờ này');
          }

          const now = clock();
          if (begin <= now) throw past();
          const id = await db.create({
            customerId, staffId, service, orderCode, appointmentCode: 'LH-' + randomUUID(), start, end,
          });
          // Durable jobs become visible only after COMMIT. The V3 unique key
          // contains channel + second, so place confirmation first on a tie.
          const reminderAt = Math.max(now, begin - day);
          const confirmationAt = toSql(reminderAt) === toSql(now) ? now - 1000 : now;
          await db.queueEmail(id, customer.email, 'BOOKING_CONFIRMATION', toSql(confirmationAt));
          await db.queueEmail(id, customer.email, 'APPOINTMENT_REMINDER', toSql(reminderAt));
          return { created: true, appointment: present(await db.byId(id, customerId), now) };
        }
        throw taken();
      });
    },

    async list(customerId, { page, limit }) {
      const offset = (page - 1) * limit;
      const rows = await read.list(customerId, limit + 1, offset);
      const now = clock();
      return { items: rows.slice(0, limit).map(row => present(row, now)), page, limit, hasMore: rows.length > limit };
    },

    async detail(customerId, id) {
      const row = await read.byId(id, customerId);
      if (!row) throw missingAppointment();
      return present(row, clock());
    },

    async cancel(customerId, id, reason) {
      return transact(async db => {
        await lockCustomer(db, customerId);
        const initial = await db.byId(id, customerId);
        if (!initial) throw missingAppointment();
        await db.lockUser(initial.staffId);
        await db.lockOrder(initial.orderId);
        await db.lockAppointment(id);
        await db.lockPayment(initial.orderId);
        const row = await db.byId(id, customerId);
        if (!row) throw missingAppointment();
        // Staff reassignment must follow the same lock protocol when added.
        if (row.staffId !== initial.staffId) throw new AppError(409, 'BOOKING_BUSY', 'Lịch đang được cập nhật. Vui lòng thử lại');
        const now = clock();
        if (row.status === 'CANCELLED') return present(row, now);
        if (!cancellationAllowed(row, now)) throw cancelDenied();
        await db.cancel(id, row.orderId, toSql(now), reason ?? null);
        return present(await db.byId(id, customerId), now);
      });
    },
  };
}
