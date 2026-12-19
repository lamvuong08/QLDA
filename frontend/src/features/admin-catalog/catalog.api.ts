import { ApiError, apiRequest } from '../../services/apiClient.ts';
import type { ApiRequest } from '../../services/apiClient.ts';
import type { CatalogEntry, CatalogEntryDetails, CatalogOption, PackageDetails, ServiceDetails } from './catalog.ts';
import type { CatalogSection } from './routes.ts';

type Status = 0 | 1;
type ServicePayload = {
  danhmuc_id: number; ten_dich_vu: string; don_gia: string; thoi_luong: number;
  mo_ta_ngan: string | null; mo_ta_chi_tiet: string | null; loi_ich: string | null;
  quy_trinh: string | null; luu_y: string | null; hinh_anh: string | null; trang_thai: Status;
};
type PackagePayload = {
  dichvu_id: number; ten_goi: string; so_buoi: number; don_gia: string; thoi_han_ngay: number;
  mo_ta: string | null; chinh_sach: string | null; hinh_anh: string | null; trang_thai: Status;
};
type ServiceRow = ServicePayload & { dichvu_id: number; ten_danh_muc: string; danh_muc_trang_thai: Status };
type PackageRow = PackagePayload & { goi_id: number; ten_dich_vu: string; dich_vu_trang_thai: Status };
type CategoryRow = { danhmuc_id: number; ten_danh_muc: string; trang_thai: Status };
type Pagination = { page: number; limit: number; total: number; total_pages: number };
export type CatalogPage = { entries: CatalogEntry[]; pagination: Pagination };
type CatalogQuery = { page: number; limit?: number; search?: string; status?: Status; parentId?: number };

function toService(row: ServiceRow): CatalogEntry {
  return {
    section: 'services', id: row.dichvu_id, categoryId: row.danhmuc_id,
    categoryName: row.ten_danh_muc, categoryVisible: row.danh_muc_trang_thai === 1,
    name: row.ten_dich_vu, price: row.don_gia, minutes: row.thoi_luong, visible: row.trang_thai === 1,
    description: row.mo_ta_ngan ?? '', detailedDescription: row.mo_ta_chi_tiet ?? '',
    benefits: row.loi_ich ?? '', process: row.quy_trinh ?? '', notes: row.luu_y ?? '', image: row.hinh_anh ?? '',
  };
}

function toPackage(row: PackageRow): CatalogEntry {
  return {
    section: 'packages', id: row.goi_id, serviceId: row.dichvu_id,
    serviceName: row.ten_dich_vu, serviceVisible: row.dich_vu_trang_thai === 1,
    name: row.ten_goi, price: row.don_gia, sessions: row.so_buoi, validityDays: row.thoi_han_ngay,
    visible: row.trang_thai === 1, description: row.mo_ta ?? '', policy: row.chinh_sach ?? '', image: row.hinh_anh ?? '',
  };
}

function servicePayload(details: ServiceDetails): ServicePayload {
  return {
    danhmuc_id: details.categoryId, ten_dich_vu: details.name, thoi_luong: details.minutes,
    don_gia: details.price, trang_thai: details.visible ? 1 : 0, hinh_anh: details.image || null,
    mo_ta_ngan: details.description || null, mo_ta_chi_tiet: details.detailedDescription || null,
    loi_ich: details.benefits || null, quy_trinh: details.process || null, luu_y: details.notes || null,
  };
}

function packagePayload(details: PackageDetails): PackagePayload {
  return {
    dichvu_id: details.serviceId, ten_goi: details.name, so_buoi: details.sessions,
    don_gia: details.price, thoi_han_ngay: details.validityDays, trang_thai: details.visible ? 1 : 0,
    mo_ta: details.description || null, chinh_sach: details.policy || null, hinh_anh: details.image || null,
  };
}

function changedFields<T extends ServicePayload | PackagePayload>(next: T, current: T) {
  return Object.fromEntries((Object.keys(next) as (keyof T)[]).filter(key => {
    if (key === 'don_gia') return Number(next.don_gia) !== Number(current.don_gia);
    const before = current[key];
    const after = next[key];
    return (typeof before === 'string' ? before.trim() || null : before)
      !== (typeof after === 'string' ? after.trim() || null : after);
  }).map(key => [key, next[key]]));
}

export function createAdminCatalogApi(request: ApiRequest = apiRequest) {
  async function list(section: CatalogSection, query: CatalogQuery): Promise<CatalogPage> {
    const params = new URLSearchParams({ page: String(query.page), limit: String(query.limit ?? 20) });
    if (query.search?.trim()) params.set('search', query.search.trim());
    if (query.status !== undefined) params.set('trang_thai', String(query.status));
    if (query.parentId !== undefined) params.set(section === 'services' ? 'category_id' : 'service_id', String(query.parentId));
    const path = `/admin/${section}?${params}`;
    const { body, status } = await request<(ServiceRow | PackageRow)[]>(path);
    const { data, pagination } = body as typeof body & { pagination?: Pagination };
    if (!Array.isArray(data) || !pagination || !Number.isInteger(pagination.total_pages)) {
      throw new ApiError(status, 'INVALID_RESPONSE');
    }
    return { entries: data.map(row => 'goi_id' in row ? toPackage(row) : toService(row)), pagination };
  }

  async function detail(section: CatalogSection, id: number): Promise<CatalogEntry> {
    const path = `/admin/${section}/${id}`;
    return section === 'services' ? toService((await request<ServiceRow>(path)).body.data)
      : toPackage((await request<PackageRow>(path)).body.data);
  }

  return {
    async list(section: CatalogSection, query: CatalogQuery) {
      const code = /^(DV|GL)(\d+)$/i.exec(query.search?.trim() ?? '');
      if (code && code[1].toUpperCase() === (section === 'services' ? 'DV' : 'GL')) {
        const id = Number(code[2]);
        if (id > 0 && id <= 2147483647) {
          try {
            const entry = await detail(section, id);
            const parentId = entry.section === 'services' ? entry.categoryId : entry.serviceId;
            const matches = (query.parentId === undefined || query.parentId === parentId)
              && (query.status === undefined || (query.status === 1) === entry.visible);
            if (matches) return { entries: [entry], pagination: { page: 1, limit: query.limit ?? 20, total: 1, total_pages: 1 } };
          } catch (error) {
            if (!(error instanceof ApiError) || error.status !== 404) throw error;
          }
        }
      }
      return list(section, query);
    },
    detail,
    async options(section: CatalogSection): Promise<CatalogOption[]> {
      if (section === 'services') {
        const { body } = await request<CategoryRow[]>('/admin/categories');
        return body.data.map(row => ({ id: row.danhmuc_id, name: row.ten_danh_muc, visible: row.trang_thai === 1 }));
      }
      const services = new Map<number, CatalogOption>();
      let page = 1;
      let totalPages: number;
      do {
        const result = await list('services', { page, limit: 100 });
        for (const entry of result.entries) services.set(entry.id, { id: entry.id, name: entry.name, visible: entry.visible });
        totalPages = result.pagination.total_pages;
        page += 1;
      } while (page <= totalPages);
      return [...services.values()];
    },
    async create(details: CatalogEntryDetails) {
      const body = details.section === 'services' ? servicePayload(details) : packagePayload(details);
      await request(`/admin/${details.section}`, { method: 'POST', body });
    },
    async update(current: CatalogEntry, details: CatalogEntryDetails) {
      let body;
      if (current.section === 'services' && details.section === 'services') {
        body = changedFields(servicePayload(details), servicePayload(current));
      } else if (current.section === 'packages' && details.section === 'packages') {
        body = changedFields(packagePayload(details), packagePayload(current));
      } else {
        throw new Error('Catalog section mismatch');
      }
      if (!Object.keys(body).length) return false;
      await request(`/admin/${current.section}/${current.id}`, { method: 'PATCH', body });
      return true;
    },
    async setVisibility(current: CatalogEntry, visible: boolean) {
      await request(`/admin/${current.section}/${current.id}`, { method: 'PATCH', body: { trang_thai: visible ? 1 : 0 } });
    },
  };
}

export const adminCatalogApi = createAdminCatalogApi();

export function catalogErrorMessage(error: unknown) {
  if (!(error instanceof ApiError)) return 'Chưa xử lý được yêu cầu. Vui lòng thử lại.';
  switch (error.code) {
    case 'CATEGORY_NOT_FOUND': return 'Loại dịch vụ đã chọn không còn tồn tại.';
    case 'SERVICE_NOT_FOUND': return 'Dịch vụ liên kết đã chọn không còn tồn tại.';
    case 'DUPLICATE_NAME': return 'Tên này đã được sử dụng trong loại dịch vụ hoặc dịch vụ liên kết đã chọn.';
    case 'PACKAGE_IN_USE': return 'Gói đã có đơn hàng nên không thể đổi dịch vụ liên kết.';
    case 'CSRF_INVALID': return 'Yêu cầu xác thực đã hết hiệu lực. Vui lòng thử lại.';
    case 'CSRF_ORIGIN': return 'Máy chủ không chấp nhận yêu cầu từ địa chỉ trang hiện tại.';
    case 'TIMEOUT': return 'Máy chủ phản hồi quá lâu. Vui lòng thử lại.';
    case 'NETWORK_ERROR': return 'Không thể kết nối máy chủ. Vui lòng kiểm tra kết nối và thử lại.';
  }
  switch (error.status) {
    case 400: return 'Dữ liệu không hợp lệ. Vui lòng kiểm tra lại.';
    case 401: return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    case 403: return 'Bạn không có quyền quản trị danh mục.';
    case 404: return 'Không tìm thấy dịch vụ hoặc gói liệu trình.';
    case 409: return 'Dữ liệu bị xung đột. Vui lòng kiểm tra lại.';
    default: return error.status >= 500 ? 'Hệ thống đang gặp lỗi. Vui lòng thử lại sau.' : 'Chưa xử lý được yêu cầu. Vui lòng thử lại.';
  }
}
