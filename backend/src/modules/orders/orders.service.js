import { conflict, notFound } from '../../utils/AppError.js';
import { generateCode } from '../../utils/codes.js';
import {
  CODE_PREFIX,
  ORDER_CANCELLED_APPOINTMENT_REASON,
  ORDER_STATUS,
  ROLES,
} from './orders.constants.js';
import { buildOrderItem } from './orders.item.js';
import { groupItemsByOrder, toOrderView } from './orders.mapper.js';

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
}) {
  /** Lay don (da kiem tra quyen) cung chi tiet va thanh toan. */
  async function getOrderDetail(orderId, actor) {
    const order = await ordersRepository.findById(db, orderId);
    if (!order || !canAccessOrder(order, actor)) {
      throw notFound(ORDER_NOT_FOUND);
    }
    const items = await ordersRepository.findItemsByOrderIds(db, [orderId]);
    const payment = await paymentsRepository.findByOrderId(db, orderId);
    return toOrderView(order, items, payment);
  }

  function toFilters({ trang_thai: trangThai, tu_ngay: tuNgay, den_ngay: denNgay }) {
    return { trangThai, tuNgay, denNgay };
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

    return saveOrder(customerId, buildOrderItem(dichvu, goi), ghi_chu);
  }

  /**
   * Mua goi lieu trinh tu man chi tiet goi: khach chi gui goi_id,
   * dich vu suy ra tu goi. Goi, dich vu va danh muc deu phai dang ban.
   */
  async function purchasePackage(customerId, { goi_id, ghi_chu }) {
    const goi = await ordersRepository.findActivePackageById(db, goi_id);
    const dichvu = goi && (await ordersRepository.findActiveService(db, goi.dichvu_id));
    if (!goi || !dichvu) {
      throw notFound('Gói liệu trình không tồn tại hoặc đã ngừng bán');
    }

    return saveOrder(customerId, buildOrderItem(dichvu, goi), ghi_chu);
  }

  /** Ghi don PENDING + 1 muc ct_donhang. Gia lay tu DB (trong item), khong tin client. */
  async function saveOrder(customerId, item, ghiChu) {
    const orderId = await runInTransaction(async (connection) => {
      const donhangId = await ordersRepository.insertOrder(connection, {
        maDonHang: generateCode(CODE_PREFIX.ORDER, now()),
        userId: customerId,
        tongTien: item.don_gia,
        ghiChu,
      });
      await ordersRepository.insertOrderItem(connection, donhangId, item);
      return donhangId;
    });

    return getOrderDetail(orderId, { id: customerId, role: ROLES.CUSTOMER });
  }

  /** Chi huy don chua thanh toan; lich hen va nhac lich cua don bi huy theo. */
  async function cancelOrder(orderId, actor, { ly_do_huy }) {
    await runInTransaction(async (connection) => {
      const order = await ordersRepository.lockById(connection, orderId);
      if (!order || !canAccessOrder(order, actor)) {
        throw notFound(ORDER_NOT_FOUND);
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
  async function confirmPayment(orderId, staff, { phuong_thuc, ghi_chu }) {
    await runInTransaction(async (connection) => {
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
    });

    return getOrderDetail(orderId, staff);
  }

  return {
    getOrderDetail,
    listMyOrders,
    listAllOrders,
    createOrder,
    purchasePackage,
    cancelOrder,
    confirmPayment,
  };
}
