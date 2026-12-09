import { notFound } from '../../utils/AppError.js';
import { ROLES } from '../orders/orders.constants.js';
import { toPaymentView, toSummary } from './payments.mapper.js';

const PAYMENT_NOT_FOUND = 'Không tìm thấy giao dịch thanh toán';

/**
 * Ket qua thanh toan tai quay (CASH | TRANSFER). Khach khong thanh toan qua app:
 * nhan vien ghi nhan qua POST /api/orders/:id/confirm-payment, module nay cho
 * tra cuu bien nhan va doi soat tien mat / chuyen khoan.
 */
export function createPaymentsService({ db, paymentsRepository, ordersRepository }) {
  async function listPayments(filters, { page, limit }) {
    const [{ payments, total }, summaryRows] = await Promise.all([
      paymentsRepository.findPage(db, filters, { limit, offset: (page - 1) * limit }),
      paymentsRepository.sumByMethod(db, filters),
    ]);

    return {
      items: payments.map((row) => toPaymentView(row)),
      page,
      limit,
      total,
      tong_hop: toSummary(summaryRows),
    };
  }

  function toFilters(query) {
    return {
      phuongThuc: query.phuong_thuc,
      nhanvienId: query.nhanvien_id,
      ma: query.ma,
      tuNgay: query.tu_ngay,
      denNgay: query.den_ngay,
    };
  }

  /** Nhan vien / quan tri: moi giao dich, kem tong hop doi soat theo phuong thuc. */
  function listAllPayments(query) {
    const { page, limit } = query;
    return listPayments(toFilters(query), { page, limit });
  }

  /** Khach xem cac lan da thanh toan tai quay cua minh. */
  function listMyPayments(customerId, query) {
    const { page, limit } = query;
    return listPayments({ ...toFilters(query), userId: customerId }, { page, limit });
  }

  /** Bien nhan: khach chi xem giao dich cua don minh (khac thi 404), nhan vien / quan tri xem tat ca. */
  async function getPaymentDetail(paymentId, actor) {
    const row = await paymentsRepository.findById(db, paymentId);
    if (!row || (actor.role === ROLES.CUSTOMER && row.khach_user_id !== actor.id)) {
      throw notFound(PAYMENT_NOT_FOUND);
    }
    const items = await ordersRepository.findItemsByOrderIds(db, [row.donhang_id]);
    return toPaymentView(row, items);
  }

  return { listAllPayments, listMyPayments, getPaymentDetail };
}
