export const adminServicesPath = '/quan-tri/dich-vu';
export const adminPackagesPath = '/quan-tri/goi-lieu-trinh';

export function matchAdminCatalog(path: string) {
  if (path === adminServicesPath) return 'services';
  if (path === adminPackagesPath) return 'packages';
  return null;
}

export type CatalogSection = NonNullable<ReturnType<typeof matchAdminCatalog>>;
