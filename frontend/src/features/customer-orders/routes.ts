export const customerOrdersPath = '/don-hang';

export function customerOrderPath(id: number) {
  return `${customerOrdersPath}/${encodeURIComponent(id)}`;
}

export function treatmentAnchor(itemId: number) {
  return `lieu-trinh-${itemId}`;
}

export function matchCustomerOrders(path: string) {
  if (path === customerOrdersPath) return { kind: 'list' } as const;
  const detail = /^\/don-hang\/([^/]+)$/.exec(path);
  return detail ? { kind: 'detail', id: detail[1] } as const : null;
}

export type CustomerOrdersRoute = NonNullable<ReturnType<typeof matchCustomerOrders>>;
