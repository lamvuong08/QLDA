import { AppError } from '../../utils/AppError.js';
import { parseQuery, parseId } from './catalog.validation.js';
export function createCatalogService(repository) {
  return {
    async list(kind, input) {
      const q = parseQuery(kind, input);
      const { data, total } = await repository.list(kind, q);
      return { data, pagination: { page: q.page, limit: q.limit, total, total_pages: Math.ceil(total / q.limit) } };
    },
    async detail(kind, input) {
      const row = await repository.detail(kind, parseId(input));
      if (!row) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy tài nguyên đang kinh doanh');
      return row;
    },
  };
}
