import { AppError } from '../../utils/AppError.js';
import { toSql } from '../appointments/appointment-time.js';
import { covers, planLeave } from './shift-leave.js';
import { datesInRange, parseOwnShiftQuery, parseShiftId, parseShiftQuery } from './shifts.validation.js';

const shiftNotFound = () => new AppError(404, 'SHIFT_NOT_FOUND', 'Không tìm thấy ca làm việc');
const staffNotFound = () => new AppError(404, 'STAFF_NOT_FOUND', 'Nhân viên không tồn tại hoặc không còn hoạt động');
const past = () => new AppError(409, 'SHIFT_IN_PAST', 'Không thể tạo hoặc sửa ca của ngày đã qua');
const planChanged = () => new AppError(409, 'LEAVE_PLAN_CHANGED', 'Lịch hẹn vừa thay đổi. Vui lòng xem lại danh sách');
const overlap = () => new AppError(409, 'SHIFT_OVERLAP', 'Nhân viên đã có ca trùng khoảng thời gian này');
const sql = time => time.length === 5 ? time + ':00' : time;
const intersects = (a, b) => a.starts < b.ends && a.ends > b.starts;
const present = row => ({
  id: row.id, staffId: row.staffId, staffName: row.staffName, date: row.date,
  starts: row.starts.slice(0, 5), ends: row.ends.slice(0, 5), active: Boolean(row.active),
});

export function createShiftsService({ repository, clock = Date.now }) {
  const today = () => toSql(clock()).slice(0, 10);

  async function transact(work) {
    try {
      return await repository.transact(work);
    } catch (error) {
      if (['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT'].includes(error?.code)) {
        throw new AppError(409, 'SHIFT_BUSY', 'Ca làm việc đang được cập nhật. Vui lòng thử lại');
      }
      throw error;
    }
  }

  /** Adds to each active shift the appointments its staff member has to serve. */
  async function withAppointments(shifts, { from, to }) {
    const staffIds = [...new Set(shifts.map(row => row.staffId))];
    const appointments = staffIds.length ? await repository.staffAppointments(staffIds, from, to) : [];
    return shifts.map(row => ({
      ...present(row),
      appointments: appointments
        .filter(item => row.active && item.staffId === row.staffId && item.starts.startsWith(row.date) && covers(row, item))
        .map(item => ({
          id: item.id, status: item.status, starts: item.starts.slice(11, 16), ends: item.ends.slice(11, 16),
          customerName: item.customerName, serviceName: item.serviceName,
        })),
    }));
  }

  async function leave(db, id, lock) {
    let shift = await db.byId(id);
    if (!shift) throw shiftNotFound();
    const dayShifts = async () => (await db.list({ from: shift.date, to: shift.date })).filter(row => row.active);
    const staffIds = [...new Set([shift.staffId, ...(await dayShifts()).map(row => row.staffId)])].sort((a, b) => a - b);
    if (lock) {
      // Same lock as booking, so nobody can book these staff until the plan is saved.
      await db.lockStaff(staffIds);
      shift = await db.byId(id);
      if (!shift) throw shiftNotFound();
    }
    if (shift.date < today()) throw past();
    if (!shift.active) throw new AppError(409, 'SHIFT_INACTIVE', 'Ca này đã tắt');
    const names = new Map((await db.activeStaff()).map(item => [item.id, item.name]));
    const others = (await dayShifts())
      .filter(row => row.staffId !== shift.staffId && staffIds.includes(row.staffId) && names.has(row.staffId));
    const plan = planLeave(shift, others, await db.staffAppointments(staffIds, shift.date), toSql(clock()));
    return { shift, plan, names };
  }

  return {
    /** Shows who would take over each appointment, without changing anything. */
    async leavePlan(rawId) {
      const { plan, names } = await leave(repository, parseShiftId(rawId), false);
      return {
        appointments: plan.map(({ item, staffId, reason }) => ({
          id: item.id, code: item.code, starts: item.starts.slice(11, 16), ends: item.ends.slice(11, 16),
          serviceName: item.serviceName, customerName: item.customerName,
          replacement: staffId ? { id: staffId, name: names.get(staffId) } : null, reason,
        })),
      };
    },

    /** Moves the appointments and turns the shift off together, or changes nothing. */
    async grantLeave(rawId, { replacements }) {
      const id = parseShiftId(rawId);
      return transact(async db => {
        const { shift, plan } = await leave(db, id, true);
        if (plan.some(row => !row.staffId)) {
          throw new AppError(409, 'NO_REPLACEMENT', 'Còn lịch hẹn chưa có người thay nên chưa thể cho nghỉ');
        }
        const approved = new Map(replacements.map(row => [row.appointment_id, row.staff_id]));
        if (replacements.length !== plan.length || plan.some(row => approved.get(row.item.id) !== row.staffId)) throw planChanged();
        for (const { item, staffId } of plan) {
          if (!await db.moveAppointment(item.id, shift.staffId, staffId)) throw planChanged();
        }
        await db.update(id, { starts: shift.starts, ends: shift.ends, active: false });
        return { shift: present(await db.byId(id)), moved: plan.length };
      });
    },

    async list(input) {
      const query = parseShiftQuery(input);
      const [shifts, staff] = await Promise.all([repository.list(query), repository.activeStaff()]);
      return { shifts: await withAppointments(shifts, query), staff };
    },

    /** Active shifts of one staff member, with the customers they serve. staffId must come from the session. */
    async listOwn(staffId, input) {
      const query = parseOwnShiftQuery(input);
      const shifts = await repository.list({ ...query, staff_id: staffId });
      return { shifts: await withAppointments(shifts.filter(row => row.active), query) };
    },

    /** Creates one shift per staff member and matching day. Days that already overlap an active shift are skipped. */
    async create({ staff_ids: staffIds, from, to, weekdays, starts, ends }) {
      if (from < today()) throw past();
      const dates = datesInRange(from, to, weekdays);
      if (!dates.length) throw new AppError(400, 'VALIDATION_ERROR', 'Khoảng ngày không chứa thứ nào đã chọn');
      const wanted = { starts: sql(starts), ends: sql(ends) };
      return transact(async db => {
        const staff = await db.lockStaff(staffIds);
        if (staff.length !== staffIds.length || staff.some(item => item.role !== 'STAFF' || !item.active)) throw staffNotFound();
        const existing = await db.staffShifts(staffIds, from, to);
        let created = 0, skipped = 0;
        for (const staffId of staffIds) {
          for (const date of dates) {
            const sameDay = existing.filter(row => row.staffId === staffId && row.date === date);
            if (sameDay.some(row => row.active && intersects(row, wanted))) { skipped++; continue; }
            // UNIQUE(staff, day, start): reuse a disabled shift that starts at the same time.
            const disabled = sameDay.find(row => row.starts === wanted.starts);
            if (disabled) await db.update(disabled.id, { ...wanted, active: true });
            else await db.insert({ staffId, date, ...wanted });
            created++;
          }
        }
        if (!created) throw overlap();
        return { created, skipped };
      });
    },

    async update(rawId, changes) {
      const id = parseShiftId(rawId);
      return transact(async db => {
        const initial = await db.byId(id);
        if (!initial) throw shiftNotFound();
        const [staff] = await db.lockStaff([initial.staffId]);
        const current = await db.byId(id);
        if (!current) throw shiftNotFound();
        if (current.date < today()) throw past();
        const next = {
          starts: changes.starts ? sql(changes.starts) : current.starts,
          ends: changes.ends ? sql(changes.ends) : current.ends,
          active: changes.active ?? Boolean(current.active),
        };
        if (next.starts >= next.ends) throw new AppError(400, 'VALIDATION_ERROR', 'Giờ kết thúc phải sau giờ bắt đầu');
        if (next.active && (staff?.role !== 'STAFF' || !staff.active)) throw staffNotFound();
        const others = (await db.staffShifts([current.staffId], current.date, current.date)).filter(row => row.id !== id);
        if (next.active && others.some(row => row.active && intersects(row, next))) throw overlap();
        if (others.some(row => row.starts === next.starts)) {
          throw new AppError(409, 'SHIFT_START_TAKEN', 'Đã có ca khác bắt đầu cùng giờ trong ngày này');
        }
        if (current.active) {
          const stranded = (await db.openAppointments(current.staffId, current.date))
            .filter(item => covers(current, item) && !(next.active && covers(next, item)));
          if (stranded.length) {
            throw new AppError(409, 'SHIFT_HAS_APPOINTMENTS', 'Ca này đang có lịch hẹn của khách nên không thể tắt hoặc thu hẹp');
          }
        }
        await db.update(id, next);
        return present(await db.byId(id));
      });
    },
  };
}
