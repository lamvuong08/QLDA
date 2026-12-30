import { sendSuccess } from '../../utils/response.js';

/** Controller mong: lay du lieu da validate, goi service, tra JSON. */
export function createOrdersController(ordersService) {
  return {
    async create(req, res) {
      const order = await ordersService.createOrder(req.user.id, req.validated.body);
      sendSuccess(res, order, 'Tạo đơn hàng thành công', 201);
    },

    async createPackage(req, res) {
      const order = await ordersService.createPackageOrder(req.body);
      res.set('Cache-Control', 'no-store');
      sendSuccess(res, order, 'Lập đơn bán gói tại quầy thành công', 201);
    },

    async listMine(req, res) {
      const result = await ordersService.listMyOrders(req.user.id, req.validated.query);
      sendSuccess(res, result, 'Lấy lịch sử đơn hàng thành công');
    },

    async listAll(req, res) {
      const result = await ordersService.listAllOrders(req.validated.query);
      sendSuccess(res, result, 'Lấy danh sách đơn hàng thành công');
    },

    async searchCustomers(req, res) {
      sendSuccess(res, await ordersService.searchCustomers(req.validated.query), 'Lấy danh sách khách hàng thành công');
    },

    async getById(req, res) {
      const order = await ordersService.getOrderDetail(req.validated.params.id, req.user);
      sendSuccess(res, order, 'Lấy chi tiết đơn hàng thành công');
    },

    async cancel(req, res) {
      res.set('Cache-Control', 'no-store');
      const order = await ordersService.cancelOrder(
        req.validated.params.id,
        req.user,
        req.body,
      );
      sendSuccess(res, order, 'Hủy đơn hàng thành công');
    },

    async confirmPayment(req, res) {
      const order = await ordersService.confirmPayment(
        req.validated.params.id,
        req.user,
        req.body,
      );
      sendSuccess(res, order, 'Xác nhận thanh toán thành công');
    },
  };
}
