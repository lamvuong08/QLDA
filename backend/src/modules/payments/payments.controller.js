import { sendSuccess } from '../../utils/response.js';

/** Controller mong: lay du lieu da validate, goi service, tra JSON. */
export function createPaymentsController(paymentsService) {
  return {
    async listAll(req, res) {
      const result = await paymentsService.listAllPayments(req.validated.query);
      sendSuccess(res, result, 'Lấy danh sách thanh toán thành công');
    },

    async listMine(req, res) {
      const result = await paymentsService.listMyPayments(req.user.id, req.validated.query);
      sendSuccess(res, result, 'Lấy lịch sử thanh toán thành công');
    },

    async getById(req, res) {
      const payment = await paymentsService.getPaymentDetail(req.validated.params.id, req.user);
      sendSuccess(res, payment, 'Lấy biên nhận thanh toán thành công');
    },
  };
}
