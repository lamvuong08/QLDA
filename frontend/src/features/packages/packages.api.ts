import { ApiError, apiRequest } from '../../services/apiClient.ts';
import type { ApiRequest } from '../../services/apiClient.ts';

export type TreatmentPackage = {
  id: string;
  name: string;
  description: string | null;
  sessions: number;
  priceValue: number;
  validityDays: number | null;
  policy: string | null;
  image: string | null;
  serviceId: string;
  serviceName: string;
  minutesPerSession: number;
  categoryId: string;
  categoryName: string;
};

type PackagePage = { items: TreatmentPackage[]; page: number; totalPages: number };
const invalid = () => new ApiError(200, 'INVALID_RESPONSE');

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid();
  return value as Record<string, unknown>;
}

function integer(value: unknown, min = 1, max = Number.MAX_SAFE_INTEGER) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) throw invalid();
  return value;
}

const maxId = 2147483647;
export function isPublicPackageId(id: string) {
  return /^\d+$/.test(id) && Number(id) >= 1 && Number(id) <= maxId;
}

function requiredText(value: unknown) {
  if (typeof value !== 'string' || !value.trim()) throw invalid();
  return value.trim();
}

function optionalText(value: unknown) {
  if (value == null) return null;
  if (typeof value !== 'string') throw invalid();
  return value.trim() || null;
}

export function mapApiPackageToTreatmentPackage(value: unknown): TreatmentPackage {
  const row = record(value);
  const amount = typeof row.don_gia === 'string' ? row.don_gia : typeof row.don_gia === 'number' ? String(row.don_gia) : '';
  const priceValue = Number(amount);
  if (!/^\d{1,13}(?:\.\d{1,2})?$/.test(amount) || priceValue <= 0) throw invalid();
  return {
    id: String(integer(row.goi_id, 1, maxId)),
    name: requiredText(row.ten_goi),
    description: optionalText(row.mo_ta),
    sessions: integer(row.so_buoi),
    priceValue,
    validityDays: row.thoi_han_ngay == null ? null : integer(row.thoi_han_ngay),
    policy: optionalText(row.chinh_sach),
    image: optionalText(row.hinh_anh),
    serviceId: String(integer(row.dichvu_id, 1, maxId)),
    serviceName: requiredText(row.ten_dich_vu),
    minutesPerSession: integer(row.thoi_luong),
    categoryId: String(integer(row.danhmuc_id, 1, maxId)),
    categoryName: requiredText(row.ten_danh_muc),
  };
}

export function createPublicPackagesApi(request: ApiRequest = apiRequest) {
  async function list(page: number, limit: number, signal?: AbortSignal): Promise<PackagePage> {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    const { body } = await request<unknown>(`/packages?${params}`, { signal });
    const pagination = record(record(body).pagination);
    const total = integer(pagination.total, 0);
    const totalPages = integer(pagination.total_pages, 0, 1000000);
    if (pagination.page !== page || pagination.limit !== limit || totalPages !== Math.ceil(total / limit)
      || !Array.isArray(body.data) || body.data.length > limit) throw invalid();
    return { items: body.data.map(mapApiPackageToTreatmentPackage), page, totalPages };
  }

  return {
    list,
    async detail(id: string, signal?: AbortSignal) {
      if (!isPublicPackageId(id)) throw new ApiError(404, 'NOT_FOUND');
      const { body } = await request<unknown>(`/packages/${Number(id)}`, { signal });
      const item = mapApiPackageToTreatmentPackage(body.data);
      if (item.id !== String(Number(id))) throw invalid();
      return item;
    },
    async listAll(signal?: AbortSignal) {
      const items = new Map<string, TreatmentPackage>();
      let page = 1;
      while (true) {
        signal?.throwIfAborted();
        const result = await list(page, 100, signal);
        for (const item of result.items) items.set(item.id, item);
        if (page >= result.totalPages) return [...items.values()];
        page++;
      }
    },
  };
}

export const publicPackagesApi = createPublicPackagesApi();
