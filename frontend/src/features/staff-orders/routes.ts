export const staffOrdersPath = '/nhan-vien/don-hang';
export const createStaffOrderPath = `${staffOrdersPath}/lap-don`;

export function staffOrderPath(id: number, step?: 'thanh-toan' | 'ket-qua') {
  return `${staffOrdersPath}/${encodeURIComponent(id)}${step ? `/${step}` : ''}`;
}

export function matchStaffOrders(path: string) {
  if (path === staffOrdersPath) return { kind: 'list' } as const;
  if (path === createStaffOrderPath) return { kind: 'create' } as const;
  const match = /^\/nhan-vien\/don-hang\/([^/]+)(?:\/(thanh-toan|ket-qua))?$/.exec(path);
  if (!match) return null;
  const [, id, step] = match;
  const kind = step === 'thanh-toan' || step === 'ket-qua' ? step : 'detail';
  return { kind, id } as const;
}

export type StaffOrdersRoute = NonNullable<ReturnType<typeof matchStaffOrders>>;
