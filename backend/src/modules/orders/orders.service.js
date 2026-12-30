import { AppError } from '../../utils/AppError.js';
import { generateCode } from '../../utils/codes.js';
import {
  CODE_PREFIX,
  ORDER_CANCELLED_APPOINTMENT_REASON,
  ORDER_STATUS,
  ROLES,
} from './orders.constants.js';
import { buildOrderItem } from './orders.item.js';
import { groupItemsByOrder, toOrderView } from './orders.mapper.js';
import { needsPackageConfirmation, packageConfirmationEmail } from './orders.email.js';

const notFound = message => new AppError(404, 'NOT_FOUND', message);
const conflict = message => new AppError(409, 'CONFLICT', message);

const ORDER_NOT_FOUND = 'Không tìm thấy đơn hàng';

/** Khach chi duoc thao tac tren don cua minh; nhan vien / quan tri duoc xem moi don. */
function canAccessOrder(order, actor) {
  return actor.role !== ROLES.CUSTOMER || order.user_id === actor.id;
}

/**
 * Nghiep vu don hang. Phu thuoc duoc truyen vao (db, repository, transaction, dong ho)
 * de co the kiem thu ma khong can MySQL.
 */
export function createOrdersService({
  db,
  runInTransaction,
  ordersRepository,
  paymentsRepository,
  now = () => new Date(),
  mailer = { enabled: false },
}) {
  /** Lay don (da kiem tra quyen) cung chi tiet va thanh toan. */
  async function getOrderDetail(orderId, actor, connection = db) {
    const order = await ordersRepository.findById(connection, orderId);
    if (!order || !canAccessOrder(order, actor)) {
      throw notFound(ORDER_NOT_FOUND);
    }
    const items = await ordersRepository.findItemsByOrderIds(connection, [orderId]);
    const payment = await paymentsRepository.findByOrderId(connection, orderId);
    return toOrderView(order, items, payment);
  }

  function toFilters({ trang_thai: trangThai, tu_ngay: tuNgay, den_ngay: denNgay, search }) {
    return { trangThai, tuNgay, denNgay, search: search || undefined };
  }

  async function listOrders(filters, { page, limit }) {
    const { orders, total } = await ordersRepository.findPage(db, filters, {
      limit,
      offset: (page - 1) * limit,
    });
    const items = await ordersRepository.findItemsByOrderIds(
      db,
      orders.map((order) => order.donhang_id),
    );
    const itemsByOrder = groupItemsByOrder(items);

    return {
      items: orders.map((order) => toOrderView(order, itemsByOrder.get(order.donhang_id) ?? [])),
      page,
      limit,
      total,
    };
  }

  /** Khach xem lich su don cua chinh minh. */
  function listMyOrders(customerId, query) {
    const { page, limit, ...filters } = query;
    return listOrders({ ...toFilters(filters), userId: customerId }, { page, limit });
  }

  /** Nhan vien / quan tri xem moi don. */
  function listAllOrders(query) {
    const { page, limit, user_id: userId, ...filters } = query;
    return listOrders({ ...toFilters(filters), userId }, { page, limit });
  }

  /** QLDA-52: quay tim khach hang dang hoat dong de lap don. */
  function searchCustomers({ search, limit }) {
    return ordersRepository.searchActiveCustomers(db, search || '', limit);
  }

  /** Khach dang ky 1 dich vu le hoac 1 goi lieu trinh -> don PENDING, cho thanh toan tai quay. */
  async function createOrder(customerId, { dichvu_id, goi_id, ghi_chu }) {
    const dichvu = await ordersRepository.findActiveService(db, dichvu_id);
    if (!dichvu) {
      throw notFound('Dịch vụ không tồn tại hoặc đã ngừng cung cấp');
    }

    let goi = null;
    if (goi_id) {
      goi = await ordersRepository.findActivePackage(db, goi_id, dichvu_id);
      if (!goi) {
        throw notFound('Gói liệu trình không tồn tại, không thuộc dịch vụ này hoặc đã ngừng bán');
      }
    }

    // Gia luon lay tu DB, khong tin du lieu client gui len.
    const item = buildOrderItem(dichvu, goi);

    const orderId = await runInTransaction(connection => insertOrderWithItem(connection, customerId, item, ghi_chu));
    return getOrderDetail(orderId, { id: customerId, role: ROLES.CUSTOMER });
  }

  async function insertOrderWithItem(connection, customerId, item, note) {
    const orderId = await ordersRepository.insertOrder(connection, {
      maDonHang: generateCode(CODE_PREFIX.ORDER, now()),
      userId: customerId,
      tongTien: item.don_gia,
      ghiChu: note,
    });
    await ordersRepository.insertOrderItem(connection, orderId, item);
    return orderId;
  }

  function createPackageOrder({ customer_id: customerId, goi_id: packageId, ghi_chu: note }) {
    return runInTransaction(async connection => {
      if (!await ordersRepository.lockActiveCustomer(connection, customerId)) {
        throw notFound('Không tìm thấy khách hàng đang hoạt động');
      }
      const offer = await ordersRepository.lockSellablePackage(connection, packageId);
      if (!offer) throw notFound('Gói liệu trình không tồn tại hoặc đã ngừng bán');

      const item = buildOrderItem(offer, offer);
      const orderId = await insertOrderWithItem(connection, customerId, item, note);
      return getOrderDetail(orderId, { id: customerId, role: ROLES.CUSTOMER }, connection);
    });
  }

  /** Chi huy don chua thanh toan; lich hen va nhac lich cua don bi huy theo. */
  async function cancelOrder(orderId, actor, { ly_do_huy }) {
    await runInTransaction(async (connection) => {
      const order = await ordersRepository.lockById(connection, orderId);
      if (!order || !canAccessOrder(order, actor)) {
        throw notFound(ORDER_NOT_FOUND);
      }
      if (actor.role === ROLES.STAFF || actor.role === ROLES.ADMIN) {
        const items = await ordersRepository.findItemsByOrderIds(connection, [orderId]);
        if (!items.length || items.some(item => !item.goi_id)) throw notFound(ORDER_NOT_FOUND);
        if (order.trang_thai === ORDER_STATUS.CANCELLED) return;
        if (items.some(item => item.so_buoi_da_dung || item.so_buoi_da_dat) ||
            await paymentsRepository.findByOrderId(connection, orderId)) {
          throw conflict('Không thể hủy đơn đã thanh toán hoặc đã có buổi liệu trình');
        }
      }
      if (order.trang_thai !== ORDER_STATUS.PENDING) {
        throw conflict('Chỉ hủy được đơn đang chờ thanh toán');
      }

      await ordersRepository.cancelPendingReminders(connection, orderId);
      await ordersRepository.cancelBookedAppointments(
        connection,
        orderId,
        now(),
        ORDER_CANCELLED_APPOINTMENT_REASON,
      );
      await ordersRepository.markCancelled(connection, orderId, ly_do_huy);
    });

    return getOrderDetail(orderId, actor);
  }

  /**
   * Nhan vien thu du tien tai quay: ghi 1 giao dich, chuyen don sang CONFIRMED
   * va kich hoat han su dung cua goi - tat ca trong mot transaction.
   */
  async function confirmPayment(orderId, staff, input) {
    const order = await recordPayment(orderId, staff, input);
    return { ...order, email_xac_nhan: await sendPackageConfirmation(order) };
  }

  /**
   * QLDA-51: email xac nhan mua goi, gui SAU khi transaction thanh toan da commit.
   * Loi gui mail khong lam hong thanh toan da ghi; ket qua tra ve de quay le tan biet.
   * NOT_APPLICABLE: don dich vu le (xac nhan dat lich do QLDA-30 xep hang trong nhaclich).
   */
  async function sendPackageConfirmation(order) {
    if (!needsPackageConfirmation(order)) return 'NOT_APPLICABLE';
    if (!mailer?.enabled || typeof mailer.send !== 'function') return 'DISABLED';
    try {
      await mailer.send(packageConfirmationEmail(order));
      return 'SENT';
    } catch {
      // Khong log noi dung loi SMTP (co the chua thong tin may chu/tai khoan).
      return 'FAILED';
    }
  }

  async function recordPayment(orderId, staff, { phuong_thuc, ghi_chu }) {
    return runInTransaction(async (connection) => {
      const order = await ordersRepository.lockById(connection, orderId);
      if (!order) {
        throw notFound(ORDER_NOT_FOUND);
      }
      if (order.trang_thai !== ORDER_STATUS.PENDING) {
        throw conflict('Chỉ xác nhận thanh toán cho đơn đang chờ thanh toán');
      }

      const paidAt = now();
      await paymentsRepository.insert(connection, {
        donhangId: orderId,
        maThanhToan: generateCode(CODE_PREFIX.PAYMENT, paidAt),
        soTien: order.tong_tien,
        phuongThuc: phuong_thuc,
        nhanvienId: staff.id,
        ngayThanhToan: paidAt,
        ghiChu: ghi_chu,
      });
      await ordersRepository.markConfirmed(connection, orderId, paidAt);
      await ordersRepository.activatePackages(connection, orderId, paidAt);
      return getOrderDetail(orderId, staff, connection);
    });
  }

  return {
    getOrderDetail,
    listMyOrders,
    listAllOrders,
    searchCustomers,
    createOrder,
    createPackageOrder,
    cancelOrder,
    confirmPayment,
  };
}
