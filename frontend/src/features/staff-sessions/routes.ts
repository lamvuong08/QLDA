export const staffSessionsPath = '/nhan-vien/buoi-lieu-trinh';

export function staffSessionOrderPath(orderId: number) {
  return `${staffSessionsPath}/${encodeURIComponent(orderId)}`;
}

export function matchStaffSessions(path: string) {
  if (path === staffSessionsPath) return { kind: 'list' } as const;
  const match = /^\/nhan-vien\/buoi-lieu-trinh\/([^/]+)$/.exec(path);
  if (!match) return null;
  return { kind: 'detail', id: match[1] } as const;
}

export type StaffSessionsRoute = NonNullable<ReturnType<typeof matchStaffSessions>>;
