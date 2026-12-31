export const adminOrdersPath = '/quan-tri/don-hang';

export function adminOrderPath(id: number) {
  return `${adminOrdersPath}/${encodeURIComponent(id)}`;
}

export function matchAdminOrders(path: string) {
  if (path === adminOrdersPath) return { kind: 'list' } as const;
  if (path === `${adminOrdersPath}/lap-don`) return null;
  const match = /^\/quan-tri\/don-hang\/([^/]+)$/.exec(path);
  if (!match) return null;
  return { kind: 'detail', id: match[1] } as const;
}

export type AdminOrdersRoute = NonNullable<ReturnType<typeof matchAdminOrders>>;
