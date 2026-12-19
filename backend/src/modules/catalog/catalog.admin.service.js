import { AppError } from '../../utils/AppError.js';
import { parseAdminId, parseAdminQuery } from './catalog.admin.validation.js';

// QLDA-22: business errors of the admin catalog. Rows are never deleted; hiding uses trang_thai = 0.
const errors = {
  services: {
    NOT_FOUND: () => new AppError(404, 'NOT_FOUND', 'Không tìm thấy dịch vụ'),
    PARENT_NOT_FOUND: () => new AppError(400, 'CATEGORY_NOT_FOUND', 'Loại dịch vụ không tồn tại'),
    DUPLICATE_NAME: () => new AppError(409, 'DUPLICATE_NAME', 'Loại dịch vụ này đã có dịch vụ cùng tên'),
  },
  packages: {
    NOT_FOUND: () => new AppError(404, 'NOT_FOUND', 'Không tìm thấy gói liệu trình'),
    PARENT_NOT_FOUND: () => new AppError(400, 'SERVICE_NOT_FOUND', 'Dịch vụ liên kết không tồn tại'),
    DUPLICATE_NAME: () => new AppError(409, 'DUPLICATE_NAME', 'Dịch vụ này đã có gói cùng tên'),
    PACKAGE_IN_USE: () => new AppError(409, 'PACKAGE_IN_USE', 'Gói đã có đơn hàng nên không thể đổi dịch vụ liên kết. Hãy ẩn gói này và tạo gói mới'),
  },
};
const unwrap = (kind, result) => {
  if (result.error) throw errors[kind][result.error]();
  return result.row;
};

export function createCatalogAdminService(repository) {
  return {
    listCategories: () => repository.listCategories(),
    async list(kind, input) {
      const q = parseAdminQuery(kind, input);
      const { data, total } = await repository.list(kind, q);
      return { data, pagination: { page: q.page, limit: q.limit, total, total_pages: Math.ceil(total / q.limit) } };
    },
    async detail(kind, rawId) {
      const row = await repository.detail(kind, parseAdminId(rawId));
      if (!row) throw errors[kind].NOT_FOUND();
      return row;
    },
    create: async (kind, data) => unwrap(kind, await repository.create(kind, data)),
    update: async (kind, rawId, changes) => unwrap(kind, await repository.update(kind, parseAdminId(rawId), changes)),
  };
}
