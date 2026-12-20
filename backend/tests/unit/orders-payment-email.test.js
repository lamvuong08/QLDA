// QLDA-51 unit tests: package purchase confirmation email after counter payment (no MySQL, no SMTP).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createOrdersService } from '../../src/modules/orders/orders.service.js';
import { displayDateTime, needsPackageConfirmation, packageConfirmationEmail } from '../../src/modules/orders/orders.email.js';
import { listOrdersQuery } from '../../src/modules/orders/orders.validation.js';

const packageItem = { ctdh_id: 1, donhang_id: 100, dichvu_id: 3, goi_id: 7, ten_hang_muc: 'Gói 10 buổi', don_gia: '4000000.00', tong_so_buoi: 10,
  thoi_luong: 60, thoi_han_ngay: 180, ngay_kich_hoat: '2026-12-08 09:00:00', ngay_het_han: '2027-06-06 09:00:00' };
const singleItem = { ...packageItem, goi_id: null, ten_hang_muc: 'Massage', tong_so_buoi: 1, thoi_han_ngay: null, ngay_kich_hoat: null, ngay_het_han: null };
const orderRow = (trang_thai = 'CONFIRMED') => ({ donhang_id: 100, ma_don_hang: 'DH20261208-A1B2C3', user_id: 5, tong_tien: '4000000.00', trang_thai,
  ngay_tao: '2026-12-08 08:00:00', ngay_xac_nhan: '2026-12-08 09:00:00', ly_do_huy: null, ghi_chu: null,
  khach_ho_ten: 'Nguyễn An', khach_email: 'an@example.test', khach_sdt: '0901234567' });
const payment = { ma_thanh_toan: 'TT20261208-ABCDEF', so_tien: '4000000.00', phuong_thuc: 'TRANSFER', nhanvien_id: 9, ngay_thanh_toan: '2026-12-08 09:00:00', ghi_chu: null };

function setup({ items = [packageItem], mailer, status = 'CONFIRMED' } = {}) {
  const calls = [];
  const ordersRepository = {
    lockById: async () => ({ donhang_id: 100, user_id: 5, tong_tien: '4000000.00', trang_thai: 'PENDING' }),
    markConfirmed: async () => calls.push('markConfirmed'),
    activatePackages: async () => calls.push('activatePackages'),
    findById: async () => orderRow(status),
    findItemsByOrderIds: async () => items,
  };
  const paymentsRepository = { insert: async () => calls.push('payments.insert'), findByOrderId: async () => payment };
  const service = createOrdersService({
    db: 'pool', runInTransaction: async work => { const r = await work('connection'); calls.push('commit'); return r; },
    ordersRepository, paymentsRepository, now: () => new Date('2026-12-08T09:00:00+07:00'), mailer,
  });
  return { service, calls };
}
const staff = { id: 9, role: 'STAFF' };

describe('package confirmation email content', () => {
  it('uses the stored snapshot: code, package, sessions, validity, total, method', () => {
    const order = { ...orderRow(), khach_hang: { user_id: 5, ho_ten: 'Nguyễn An', email: 'an@example.test' }, chi_tiet: [packageItem], thanh_toan: payment };
    const mail = packageConfirmationEmail(order);
    assert.equal(mail.to, 'an@example.test');
    assert.equal(mail.subject, 'An Mộc Spa - Xác nhận mua gói DH20261208-A1B2C3');
    for (const text of ['Xin chào Nguyễn An', 'Mã đơn: DH20261208-A1B2C3', 'Gói: Gói 10 buổi', 'Số buổi: 10 buổi × 60 phút',
      'từ 08/12/2026 09:00 đến 06/06/2027 09:00', 'Tổng thanh toán: 4.000.000 đ', 'Phương thức: Chuyển khoản tại quầy', 'Mã thanh toán: TT20261208-ABCDEF']) {
      assert.ok(mail.text.includes(text), text);
    }
    assert.equal(/password|token|nhanvien_id/i.test(mail.text), false);
  });

  it('applies only to CONFIRMED orders that contain a package and have a customer email', () => {
    const base = { trang_thai: 'CONFIRMED', khach_hang: { email: 'a@b.test' }, chi_tiet: [packageItem] };
    assert.equal(needsPackageConfirmation(base), true);
    assert.equal(needsPackageConfirmation({ ...base, chi_tiet: [singleItem] }), false);
    assert.equal(needsPackageConfirmation({ ...base, trang_thai: 'PENDING' }), false);
    assert.equal(needsPackageConfirmation({ ...base, khach_hang: { email: null } }), false);
    assert.equal(needsPackageConfirmation(null), false);
  });

  it('formats DATETIME strings and Date objects in Vietnam time', () => {
    assert.equal(displayDateTime('2027-06-06 09:05:00'), '06/06/2027 09:05');
    assert.equal(displayDateTime(new Date('2026-12-08T02:00:00Z')), '08/12/2026 09:00');
    assert.equal(displayDateTime(null), '');
  });
});

describe('confirmPayment sends the email after the transaction commits', () => {
  it('SENT: one mail to the customer, only after commit', async () => {
    const sent = [];
    const { service, calls } = setup({ mailer: { enabled: true, async send(mail) { calls.push('mail'); sent.push(mail); } } });
    const result = await service.confirmPayment(100, staff, { phuong_thuc: 'TRANSFER', ghi_chu: null });
    assert.equal(result.email_xac_nhan, 'SENT');
    assert.equal(sent.length, 1); assert.equal(sent[0].to, 'an@example.test');
    assert.ok(calls.indexOf('mail') > calls.indexOf('commit'));
  });

  it('FAILED mail never undoes the recorded payment', async () => {
    const { service, calls } = setup({ mailer: { enabled: true, async send() { throw new Error('SMTP secret host'); } } });
    const result = await service.confirmPayment(100, staff, { phuong_thuc: 'CASH', ghi_chu: null });
    assert.equal(result.email_xac_nhan, 'FAILED'); assert.equal(result.trang_thai, 'CONFIRMED');
    assert.ok(calls.includes('payments.insert') && calls.includes('commit'));
    assert.equal(JSON.stringify(result).includes('SMTP'), false);
  });

  it('DISABLED when mail is off; NOT_APPLICABLE for single-service orders', async () => {
    assert.equal((await setup({ mailer: { enabled: false } }).service.confirmPayment(100, staff, { phuong_thuc: 'CASH' })).email_xac_nhan, 'DISABLED');
    assert.equal((await setup().service.confirmPayment(100, staff, { phuong_thuc: 'CASH' })).email_xac_nhan, 'DISABLED');
    let called = false;
    const single = setup({ items: [singleItem], mailer: { enabled: true, async send() { called = true; } } });
    assert.equal((await single.service.confirmPayment(100, staff, { phuong_thuc: 'CASH' })).email_xac_nhan, 'NOT_APPLICABLE');
    assert.equal(called, false);
  });
});

describe('staff order list query', () => {
  it('accepts status/customer/date filters and rejects unknown, repeated or reversed input', () => {
    assert.deepEqual(listOrdersQuery.parse({ trang_thai: 'PENDING', user_id: '5', page: '2' }), { trang_thai: 'PENDING', user_id: 5, page: 2, limit: 10 });
    for (const q of [{ trang_thai: 'PAID' }, { user_id: '0' }, { user_id: ['1', '2'] }, { sort: 'x' }, { limit: '51' }, { tu_ngay: '2026-12-10', den_ngay: '2026-12-01' }]) {
      assert.equal(listOrdersQuery.safeParse(q).success, false, JSON.stringify(q));
    }
  });
});
