import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { toSummary } from '../src/modules/payments/payments.mapper.js';
import { createPaymentsService } from '../src/modules/payments/payments.service.js';

const PAID_AT = new Date('2026-12-08T10:00:00+07:00');

const paymentRow = (overrides = {}) => ({
  thanhtoan_id: 3,
  ma_thanh_toan: 'TT20261208-ABC123',
  so_tien: 4000000,
  phuong_thuc: 'CASH',
  ngay_thanh_toan: PAID_AT,
  ghi_chu: null,
  donhang_id: 100,
  ma_don_hang: 'DH20261208-A1B2C3',
  tong_tien: 4000000,
  trang_thai: 'CONFIRMED',
  khach_user_id: 5,
  khach_ho_ten: 'Khách A',
  khach_email: 'a@example.com',
  khach_sdt: '0900000000',
  nhanvien_id: 9,
  nhanvien_ho_ten: 'Nhân viên B',
  ...overrides,
});

const ITEMS = [{ ctdh_id: 1, donhang_id: 100, goi_id: 7, ten_hang_muc: 'Gói 10 buổi', tong_so_buoi: 10 }];

/** Dung service voi repository gia, ghi lai cac lenh goi de kiem tra. */
function setup({ payment = paymentRow(), sums = [] } = {}) {
  const calls = [];
  const record = (name, result) => async (...args) => {
    calls.push([name, ...args.slice(1)]);
    return result;
  };

  const service = createPaymentsService({
    db: 'pool',
    paymentsRepository: {
      findById: record('findById', payment),
      findPage: record('findPage', { payments: payment ? [payment] : [], total: payment ? 1 : 0 }),
      sumByMethod: record('sumByMethod', sums),
    },
    ordersRepository: {
      findItemsByOrderIds: record('findItemsByOrderIds', ITEMS),
    },
  });
  return { service, calls };
}

const customer = (id = 5) => ({ id, role: 'CUSTOMER' });
const staff = { id: 9, role: 'STAFF' };
const page1 = { page: 1, limit: 10 };

describe('toSummary', () => {
  it('cong don theo phuong thuc, phuong thuc chua co giao dich = 0', () => {
    assert.deepEqual(toSummary([{ phuong_thuc: 'TRANSFER', so_giao_dich: 2, tong_tien: 1500000 }]), {
      so_giao_dich: 2,
      tong_tien: 1500000,
      theo_phuong_thuc: {
        CASH: { so_giao_dich: 0, tong_tien: 0 },
        TRANSFER: { so_giao_dich: 2, tong_tien: 1500000 },
      },
    });
  });

  it('cong ca tien mat va chuyen khoan', () => {
    const summary = toSummary([
      { phuong_thuc: 'CASH', so_giao_dich: 3, tong_tien: 900000 },
      { phuong_thuc: 'TRANSFER', so_giao_dich: 1, tong_tien: 4000000 },
    ]);
    assert.equal(summary.so_giao_dich, 4);
    assert.equal(summary.tong_tien, 4900000);
  });
});

describe('listAllPayments', () => {
  it('chuyen bo loc sang repository, phan trang va kem tong hop doi soat', async () => {
    const { service, calls } = setup({
      sums: [{ phuong_thuc: 'CASH', so_giao_dich: 1, tong_tien: 4000000 }],
    });

    const result = await service.listAllPayments({
      phuong_thuc: 'CASH',
      nhanvien_id: 9,
      ma: 'DH20261208-A1B2C3',
      tu_ngay: '2026-12-08',
      den_ngay: '2026-12-08',
      page: 2,
      limit: 10,
    });

    const filters = {
      phuongThuc: 'CASH',
      nhanvienId: 9,
      ma: 'DH20261208-A1B2C3',
      tuNgay: '2026-12-08',
      denNgay: '2026-12-08',
    };
    assert.deepEqual(calls.find(([name]) => name === 'findPage').slice(1), [
      filters,
      { limit: 10, offset: 10 },
    ]);
    assert.deepEqual(calls.find(([name]) => name === 'sumByMethod')[1], filters);
    assert.equal(result.total, 1);
    assert.equal(result.page, 2);
    assert.equal(result.tong_hop.theo_phuong_thuc.CASH.tong_tien, 4000000);
  });

  it('dinh dang giao dich: don, khach, nhan vien thu; danh sach khong kem chi tiet muc', async () => {
    const { service } = setup();

    const { items } = await service.listAllPayments(page1);

    assert.deepEqual(items[0].don_hang, {
      donhang_id: 100,
      ma_don_hang: 'DH20261208-A1B2C3',
      tong_tien: 4000000,
      trang_thai: 'CONFIRMED',
    });
    assert.deepEqual(items[0].nhan_vien_thu, { user_id: 9, ho_ten: 'Nhân viên B' });
    assert.equal(items[0].khach_hang.user_id, 5);
    assert.ok(!('chi_tiet' in items[0]));
  });
});

describe('listMyPayments', () => {
  it('luon loc theo khach dang dang nhap', async () => {
    const { service, calls } = setup();

    await service.listMyPayments(5, { ...page1, phuong_thuc: 'TRANSFER' });

    const [, filters] = calls.find(([name]) => name === 'findPage');
    assert.equal(filters.userId, 5);
    assert.equal(filters.phuongThuc, 'TRANSFER');
    assert.equal(calls.find(([name]) => name === 'sumByMethod')[1].userId, 5);
  });
});

describe('getPaymentDetail', () => {
  it('khach xem bien nhan cua don minh, kem chi tiet muc', async () => {
    const { service, calls } = setup();

    const payment = await service.getPaymentDetail(3, customer(5));

    assert.equal(payment.ma_thanh_toan, 'TT20261208-ABC123');
    assert.deepEqual(payment.chi_tiet, ITEMS);
    assert.deepEqual(calls.find(([name]) => name === 'findItemsByOrderIds')[1], [100]);
  });

  it('khach xem giao dich cua nguoi khac -> 404', async () => {
    const { service } = setup();
    await assert.rejects(service.getPaymentDetail(3, customer(6)), { status: 404 });
  });

  it('nhan vien xem moi giao dich', async () => {
    const { service } = setup();
    const payment = await service.getPaymentDetail(3, staff);
    assert.equal(payment.khach_hang.user_id, 5);
  });

  it('khong ton tai -> 404', async () => {
    const { service } = setup({ payment: null });
    await assert.rejects(service.getPaymentDetail(99, staff), { status: 404 });
  });
});
