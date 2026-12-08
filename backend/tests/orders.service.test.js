import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createOrdersService } from '../src/modules/orders/orders.service.js';
import { buildOrderItem } from '../src/modules/orders/orders.item.js';

const NOW = new Date('2026-12-08T09:00:00+07:00');

const DICHVU = { dichvu_id: 1, ten_dich_vu: 'Massage đá nóng', don_gia: 500000, thoi_luong: 60 };
const GOI = { goi_id: 7, dichvu_id: 1, ten_goi: 'Gói 10 buổi', so_buoi: 10, don_gia: 4000000, thoi_han_ngay: 180 };

/** Dung service voi repository gia, ghi lai cac lenh goi de kiem tra. */
function setup({ order = null, items = [], payment = null, dichvu = DICHVU, goi = GOI } = {}) {
  const calls = [];
  const record = (name, result) => async (...args) => {
    calls.push([name, ...args.slice(1)]);
    return typeof result === 'function' ? result(...args) : result;
  };

  const ordersRepository = {
    findActiveService: record('findActiveService', dichvu),
    findActivePackage: record('findActivePackage', goi),
    findActivePackageById: record('findActivePackageById', goi),
    insertOrder: record('insertOrder', 100),
    insertOrderItem: record('insertOrderItem'),
    findById: record('findById', order),
    findItemsByOrderIds: record('findItemsByOrderIds', items),
    findPage: record('findPage', { orders: order ? [order] : [], total: order ? 1 : 0 }),
    lockById: record('lockById', order),
    markConfirmed: record('markConfirmed'),
    markCancelled: record('markCancelled'),
    activatePackages: record('activatePackages'),
    cancelPendingReminders: record('cancelPendingReminders'),
    cancelBookedAppointments: record('cancelBookedAppointments'),
  };
  const paymentsRepository = {
    insert: record('payments.insert'),
    findByOrderId: record('payments.findByOrderId', payment),
  };

  const service = createOrdersService({
    db: 'pool',
    runInTransaction: (work) => work('connection'),
    ordersRepository,
    paymentsRepository,
    now: () => NOW,
  });
  return { service, calls, names: () => calls.map(([name]) => name) };
}

const pendingOrder = (overrides = {}) => ({
  donhang_id: 100,
  user_id: 5,
  tong_tien: 500000,
  trang_thai: 'PENDING',
  khach_ho_ten: 'Khách A',
  khach_email: 'a@example.com',
  khach_sdt: null,
  ...overrides,
});

const customer = (id = 5) => ({ id, role: 'CUSTOMER' });
const staff = { id: 9, role: 'STAFF' };

describe('buildOrderItem', () => {
  it('dich vu le: 1 buoi, khong co thoi han', () => {
    assert.deepEqual(buildOrderItem(DICHVU, null), {
      dichvu_id: 1,
      thoi_luong: 60,
      goi_id: null,
      ten_hang_muc: 'Massage đá nóng',
      don_gia: 500000,
      tong_so_buoi: 1,
      thoi_han_ngay: null,
    });
  });

  it('mua goi: lay gia, so buoi, thoi han cua goi va thoi luong cua dich vu', () => {
    assert.deepEqual(buildOrderItem(DICHVU, GOI), {
      dichvu_id: 1,
      thoi_luong: 60,
      goi_id: 7,
      ten_hang_muc: 'Gói 10 buổi',
      don_gia: 4000000,
      tong_so_buoi: 10,
      thoi_han_ngay: 180,
    });
  });
});

describe('createOrder', () => {
  it('tao don dich vu le voi tong tien = gia dich vu trong DB', async () => {
    const { service, calls } = setup({ order: pendingOrder() });

    await service.createOrder(5, { dichvu_id: 1, goi_id: null, ghi_chu: null });

    const [, order] = calls.find(([name]) => name === 'insertOrder');
    assert.equal(order.tongTien, 500000);
    assert.equal(order.userId, 5);
    assert.match(order.maDonHang, /^DH20261208-[0-9A-F]{6}$/);
    const [, , item] = calls.find(([name]) => name === 'insertOrderItem');
    assert.equal(item.goi_id, null);
  });

  it('mua goi: tong tien = gia ca goi', async () => {
    const { service, calls } = setup({ order: pendingOrder() });

    await service.createOrder(5, { dichvu_id: 1, goi_id: 7, ghi_chu: null });

    const [, order] = calls.find(([name]) => name === 'insertOrder');
    assert.equal(order.tongTien, 4000000);
  });

  it('bao 404 khi dich vu ngung ban, khong ghi gi vao DB', async () => {
    const { service, names } = setup({ dichvu: null });

    await assert.rejects(service.createOrder(5, { dichvu_id: 1, goi_id: null }), { status: 404 });
    assert.ok(!names().includes('insertOrder'));
  });

  it('bao 404 khi goi khong thuoc dich vu hoac ngung ban', async () => {
    const { service, names } = setup({ goi: null });

    await assert.rejects(service.createOrder(5, { dichvu_id: 1, goi_id: 7 }), { status: 404 });
    assert.ok(!names().includes('insertOrder'));
  });
});

describe('purchasePackage', () => {
  it('chi can goi_id: suy ra dich vu tu goi, tong tien = gia goi, muc la goi', async () => {
    const { service, calls } = setup({ order: pendingOrder() });

    await service.purchasePackage(5, { goi_id: 7, ghi_chu: null });

    const [, dichvuId] = calls.find(([name]) => name === 'findActiveService');
    assert.equal(dichvuId, 1);
    const [, order] = calls.find(([name]) => name === 'insertOrder');
    assert.equal(order.tongTien, 4000000);
    assert.equal(order.userId, 5);
    const [, , item] = calls.find(([name]) => name === 'insertOrderItem');
    assert.equal(item.goi_id, 7);
    assert.equal(item.tong_so_buoi, 10);
    assert.equal(item.thoi_han_ngay, 180);
  });

  it('goi khong ton tai hoac ngung ban -> 404, khong tao don', async () => {
    const { service, names } = setup({ goi: null });

    await assert.rejects(service.purchasePackage(5, { goi_id: 7, ghi_chu: null }), { status: 404 });
    assert.ok(!names().includes('insertOrder'));
  });

  it('dich vu (hoac danh muc) cua goi da ngung -> 404, khong tao don', async () => {
    const { service, names } = setup({ dichvu: null });

    await assert.rejects(service.purchasePackage(5, { goi_id: 7, ghi_chu: null }), { status: 404 });
    assert.ok(!names().includes('insertOrder'));
  });
});

describe('getOrderDetail', () => {
  it('khach xem duoc don cua minh, kem chi tiet va thanh toan', async () => {
    const { service } = setup({ order: pendingOrder(), items: [{ ctdh_id: 1 }], payment: null });

    const view = await service.getOrderDetail(100, customer(5));

    assert.equal(view.khach_hang.ho_ten, 'Khách A');
    assert.deepEqual(view.chi_tiet, [{ ctdh_id: 1 }]);
    assert.equal(view.thanh_toan, null);
    assert.equal('khach_ho_ten' in view, false);
  });

  it('khach xem don cua nguoi khac -> 404 (khong lo don ton tai)', async () => {
    const { service } = setup({ order: pendingOrder({ user_id: 6 }) });

    await assert.rejects(service.getOrderDetail(100, customer(5)), { status: 404 });
  });

  it('nhan vien xem duoc don cua bat ky khach', async () => {
    const { service } = setup({ order: pendingOrder({ user_id: 6 }) });

    const view = await service.getOrderDetail(100, staff);
    assert.equal(view.user_id, 6);
  });

  it('don khong ton tai -> 404', async () => {
    const { service } = setup({ order: null });

    await assert.rejects(service.getOrderDetail(100, staff), { status: 404 });
  });
});

describe('listMyOrders', () => {
  it('luon loc theo khach dang dang nhap va tinh offset theo trang', async () => {
    const { service, calls } = setup({ order: pendingOrder() });

    const result = await service.listMyOrders(5, { page: 3, limit: 10, trang_thai: 'PENDING' });

    const [, filters, paging] = calls.find(([name]) => name === 'findPage');
    assert.equal(filters.userId, 5);
    assert.equal(filters.trangThai, 'PENDING');
    assert.deepEqual(paging, { limit: 10, offset: 20 });
    assert.equal(result.total, 1);
  });
});

describe('cancelOrder', () => {
  it('huy don PENDING: huy nhac lich + lich hen BOOKED roi doi trang thai don', async () => {
    const { service, names, calls } = setup({ order: pendingOrder() });

    await service.cancelOrder(100, customer(5), { ly_do_huy: 'Doi y' });

    assert.deepEqual(
      names().filter((name) => name !== 'findById' && name !== 'findItemsByOrderIds' && name !== 'payments.findByOrderId'),
      ['lockById', 'cancelPendingReminders', 'cancelBookedAppointments', 'markCancelled'],
    );
    const [, , reason] = calls.find(([name]) => name === 'markCancelled');
    assert.equal(reason, 'Doi y');
  });

  it('khong huy duoc don da CONFIRMED -> 409', async () => {
    const { service, names } = setup({ order: pendingOrder({ trang_thai: 'CONFIRMED' }) });

    await assert.rejects(service.cancelOrder(100, customer(5), { ly_do_huy: null }), { status: 409 });
    assert.ok(!names().includes('markCancelled'));
  });

  it('khach huy don cua nguoi khac -> 404', async () => {
    const { service } = setup({ order: pendingOrder({ user_id: 6 }) });

    await assert.rejects(service.cancelOrder(100, customer(5), { ly_do_huy: null }), { status: 404 });
  });
});

describe('confirmPayment', () => {
  it('ghi thanh toan du tien, doi sang CONFIRMED, kich hoat goi cung thoi diem', async () => {
    const { service, calls } = setup({ order: pendingOrder({ tong_tien: 4000000 }) });

    await service.confirmPayment(100, staff, { phuong_thuc: 'CASH', ghi_chu: null });

    const [, payment] = calls.find(([name]) => name === 'payments.insert');
    assert.equal(payment.soTien, 4000000);
    assert.equal(payment.nhanvienId, 9);
    assert.equal(payment.phuongThuc, 'CASH');
    assert.match(payment.maThanhToan, /^TT20261208-[0-9A-F]{6}$/);
    assert.deepEqual(calls.find(([name]) => name === 'markConfirmed').slice(1), [100, NOW]);
    assert.deepEqual(calls.find(([name]) => name === 'activatePackages').slice(1), [100, NOW]);
  });

  it('don da thanh toan hoac da huy -> 409, khong ghi giao dich', async () => {
    for (const trang_thai of ['CONFIRMED', 'CANCELLED']) {
      const { service, names } = setup({ order: pendingOrder({ trang_thai }) });

      await assert.rejects(
        service.confirmPayment(100, staff, { phuong_thuc: 'CASH', ghi_chu: null }),
        { status: 409 },
      );
      assert.ok(!names().includes('payments.insert'));
    }
  });

  it('don khong ton tai -> 404', async () => {
    const { service } = setup({ order: null });

    await assert.rejects(
      service.confirmPayment(100, staff, { phuong_thuc: 'CASH', ghi_chu: null }),
      { status: 404 },
    );
  });
});
