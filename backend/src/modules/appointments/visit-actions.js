import { runInTransaction } from '../../config/database.js';
import { AppError } from '../../utils/AppError.js';
import { createAppointmentsRepository } from './appointments.repository.js';
import { minute, toSql } from './appointment-time.js';

const conflict = (code, message) => new AppError(409, code, message);
const missing = () => new AppError(404, 'NOT_FOUND', 'Không tìm thấy lịch hoặc đơn phù hợp');
const next = {
  BOOKED: ['CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
  CHECKED_IN: ['IN_SERVICE', 'CANCELLED'],
  IN_SERVICE: ['COMPLETED'],
};

export function checkTransition(visit, status, now) {
  if (!next[visit.status]?.includes(status) || visit.orderStatus === 'CANCELLED') {
    throw conflict('INVALID_TRANSITION', 'Không thể chuyển trạng thái lịch hẹn');
  }
  if (status === 'CHECKED_IN' && (now.slice(0, 10) !== visit.startAt.slice(0, 10) || now >= visit.endAt)) {
    throw conflict('CHECK_IN_TIME', 'Chỉ tiếp nhận trong ngày hẹn và trước giờ kết thúc');
  }
  if (status === 'NO_SHOW' && now < visit.endAt) {
    throw conflict('TOO_EARLY', 'Chưa hết giờ hẹn');
  }
  if (status === 'IN_SERVICE' && (now < visit.startAt || now >= visit.endAt || now < visit.checkedAt)) {
    throw conflict('SERVICE_TIME', 'Chưa đến giờ hoặc đã hết giờ hẹn');
  }
  if (status === 'COMPLETED' && now < visit.startedAt) {
    throw conflict('SERVICE_TIME', 'Thời gian hoàn thành không hợp lệ');
  }
  if (status === 'CANCELLED' && !visit.packageId && (visit.orderStatus !== 'PENDING' || visit.paid)) {
    throw conflict('PAID_ORDER', 'Đơn dịch vụ đã thu tiền, cần xử lý tại quầy');
  }
}

async function transaction(pool, work) {
  try {
    return await runInTransaction(pool, db => work(db, createAppointmentsRepository(db)), { readCommitted: true });
  } catch (error) {
    if (['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT'].includes(error.code)) {
      throw conflict('BOOKING_BUSY', 'Lịch đang được cập nhật. Vui lòng thử lại');
    }
    throw error;
  }
}

// All writers take the order lock before checking payment and counting sessions.
async function entitlement(db, orderId, lineId, start, end, excludeId = null) {
  const [[item]] = await db.execute(`SELECT c.goi_id AS packageId, c.tong_so_buoi AS total,
    c.ngay_kich_hoat AS activeFrom, c.ngay_het_han AS expires,
    o.trang_thai='CONFIRMED' AND p.so_tien=o.tong_tien AS paid
    FROM ct_donhang c JOIN donhang o ON o.donhang_id=c.donhang_id
    LEFT JOIN thanhtoan p ON p.donhang_id=o.donhang_id
    WHERE c.ctdh_id=? AND c.donhang_id=?`, [lineId, orderId]);
  if (!item?.paid) throw conflict('PAYMENT_REQUIRED', 'Cần thanh toán đủ trước khi thực hiện');
  if (!item.packageId) return;
  if (!item.activeFrom || !item.expires || start < item.activeFrom || start >= item.expires || end > item.expires) {
    throw conflict('PACKAGE_INACTIVE', 'Buổi nằm ngoài hạn sử dụng gói');
  }
  const [[{ reserved }]] = await db.execute(`SELECT COUNT(*) AS reserved FROM lichhen
    WHERE ctdh_id=? AND lichhen_id<>? AND trang_thai IN ('BOOKED','CHECKED_IN','IN_SERVICE','COMPLETED')`,
  [lineId, excludeId ?? 0]);
  if (reserved >= item.total) throw conflict('PACKAGE_EXHAUSTED', 'Gói không còn buổi khả dụng');
}

async function ensureFree(db, staffId, customerId) {
  const [active] = await db.execute(`SELECT 1 FROM lichhen l JOIN ct_donhang c ON c.ctdh_id=l.ctdh_id
    JOIN donhang o ON o.donhang_id=c.donhang_id
    WHERE l.trang_thai='IN_SERVICE' AND (l.nhanvien_id=? OR o.user_id=?) LIMIT 1`, [staffId, customerId]);
  if (active.length) throw conflict('SERVICE_BUSY', 'Nhân viên hoặc khách đang thực hiện dịch vụ khác');
}

export function createVisitActions(pool, clock = Date.now) {
  return {
    change(actor, id, { status, reason }, packageOrderId) {
      return transaction(pool, async (db, locks) => {
        const [[initial]] = await db.execute(`SELECT l.nhanvien_id AS staffId, c.donhang_id AS orderId,
          o.user_id AS customerId FROM lichhen l JOIN ct_donhang c ON c.ctdh_id=l.ctdh_id
          JOIN donhang o ON o.donhang_id=c.donhang_id WHERE l.lichhen_id=?`, [id]);
        if (!initial || (actor.role !== 'ADMIN' && initial.staffId !== actor.id)) throw missing();
        await locks.lockUser(initial.customerId);
        const assigned = await locks.lockUser(initial.staffId);
        await locks.lockOrder(initial.orderId);
        await locks.lockAppointment(id);
        const [[v]] = await db.execute(`SELECT l.trang_thai AS status, l.nhanvien_id AS staffId,
          l.ngay_gio_bat_dau AS startAt, l.ngay_gio_ket_thuc AS endAt, l.ngay_tiep_nhan AS checkedAt,
          l.ngay_bat_dau_thuc_te AS startedAt, c.goi_id AS packageId, c.ctdh_id AS lineId,
          o.trang_thai AS orderStatus, p.thanhtoan_id AS paid
          FROM lichhen l JOIN ct_donhang c ON c.ctdh_id=l.ctdh_id
          JOIN donhang o ON o.donhang_id=c.donhang_id LEFT JOIN thanhtoan p ON p.donhang_id=o.donhang_id
          WHERE l.lichhen_id=? AND o.donhang_id=?`, [id, initial.orderId]);
        if (!v || v.staffId !== initial.staffId || (packageOrderId && (!v.packageId || initial.orderId !== packageOrderId))) throw missing();
        if (v.status === status) return;
        const now = toSql(clock());
        checkTransition(v, status, now);
        if (status === 'IN_SERVICE' || status === 'COMPLETED') {
          await entitlement(db, initial.orderId, v.lineId, v.startedAt ?? now, v.endAt, id);
          if (status === 'IN_SERVICE') {
            if (!assigned?.active || assigned.role !== 'STAFF') throw conflict('ACCOUNT_UNAVAILABLE', 'Nhân viên không khả dụng');
            await ensureFree(db, v.staffId, initial.customerId);
          }
        }
        const cancelled = status === 'CANCELLED';
        if ((cancelled || status === 'NO_SHOW') && !v.packageId && !v.paid && v.orderStatus === 'PENDING') {
          const [[counts]] = await db.execute(`SELECT COUNT(DISTINCT c.ctdh_id) AS linesCount, COUNT(l.lichhen_id) AS visits
            FROM ct_donhang c LEFT JOIN lichhen l ON l.ctdh_id=c.ctdh_id WHERE c.donhang_id=?`, [initial.orderId]);
          if (counts.linesCount !== 1 || counts.visits !== 1) throw conflict('SHARED_ORDER', 'Đơn có nhiều hạng mục');
          await db.execute("UPDATE donhang SET trang_thai='CANCELLED',ly_do_huy=? WHERE donhang_id=?",
            [reason ?? 'Khách không đến', initial.orderId]);
        }
        await db.execute(`UPDATE lichhen SET trang_thai=?, ngay_tiep_nhan=COALESCE(?,ngay_tiep_nhan),
          ngay_bat_dau_thuc_te=COALESCE(?,ngay_bat_dau_thuc_te), ngay_hoan_thanh=?, nguoi_xac_nhan_id=?,
          ngay_huy=?, ly_do_huy=? WHERE lichhen_id=?`, [status, status === 'CHECKED_IN' ? now : null,
          status === 'IN_SERVICE' ? now : null, status === 'COMPLETED' ? now : null,
          status === 'COMPLETED' ? actor.id : null, cancelled ? now : null, cancelled ? reason : null, id]);
        await db.execute("UPDATE nhaclich SET trang_thai='CANCELLED' WHERE lichhen_id=? AND trang_thai='PENDING'", [id]);
      });
    },

    startSession(actor, orderId, { lineId, staffId }, key) {
      if (actor.role === 'STAFF' && staffId !== undefined && staffId !== actor.id) throw new AppError(403, 'FORBIDDEN', 'Chỉ được tiếp nhận cho chính mình');
      if (actor.role === 'ADMIN' && !staffId) throw new AppError(400, 'VALIDATION_ERROR', 'Cần chọn nhân viên thực hiện');
      const assigned = staffId ?? actor.id;
      const code = 'LH-G-' + key.toLowerCase();
      return transaction(pool, async (db, locks) => {
        const [[line]] = await db.execute(`SELECT o.user_id AS customerId, c.thoi_luong AS minutes
          FROM ct_donhang c JOIN donhang o ON o.donhang_id=c.donhang_id
          WHERE c.donhang_id=? AND c.ctdh_id=? AND c.goi_id IS NOT NULL`, [orderId, lineId]);
        if (!line) throw missing();
        const customer = await locks.lockUser(line.customerId);
        const staff = await locks.lockUser(assigned);
        await locks.lockOrder(orderId);
        const [[previous]] = await db.execute('SELECT lichhen_id, ctdh_id, nhanvien_id FROM lichhen WHERE ma_lich_hen=?', [code]);
        if (previous) {
          if (previous.ctdh_id !== lineId || previous.nhanvien_id !== assigned) {
            throw conflict('IDEMPOTENCY_KEY_CONFLICT', 'Mã yêu cầu đã được sử dụng');
          }
          return { created: false, id: previous.lichhen_id };
        }
        if (!staff?.active || staff.role !== 'STAFF' || !customer?.active || customer.role !== 'CUSTOMER') {
          throw conflict('ACCOUNT_UNAVAILABLE', 'Nhân viên hoặc khách hàng không khả dụng');
        }
        const now = clock();
        const start = toSql(now), end = toSql(now + line.minutes * minute);
        await entitlement(db, orderId, lineId, start, end);
        await ensureFree(db, assigned, line.customerId);
        if (start.slice(0, 10) !== end.slice(0, 10) ||
            !await locks.lockMatchingShift(assigned, start.slice(0, 10), start.slice(11), end.slice(11)) ||
            await locks.lockStaffOverlap(assigned, start, end) ||
            await locks.lockCustomerOverlap(line.customerId, start, end)) {
          throw conflict('SLOT_UNAVAILABLE', 'Ngoài ca làm hoặc trùng lịch');
        }
        try {
          const [result] = await db.execute(`INSERT INTO lichhen
            (ma_lich_hen,ctdh_id,nhanvien_id,ngay_gio_bat_dau,ngay_gio_ket_thuc,trang_thai,ngay_tiep_nhan,ngay_bat_dau_thuc_te)
            VALUES (?,?,?,?,?,'IN_SERVICE',?,?)`, [code, lineId, assigned, start, end, start, start]);
          return { created: true, id: result.insertId };
        } catch (error) {
          if (error.code === 'ER_DUP_ENTRY') throw conflict('IDEMPOTENCY_KEY_CONFLICT', 'Mã yêu cầu đã được sử dụng');
          throw error;
        }
      });
    },
  };
}
