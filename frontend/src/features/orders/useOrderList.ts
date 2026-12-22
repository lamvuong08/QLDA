import { useCallback, useState } from 'react';
import { initialOrderFilters } from './OrderControls';
import type { OrderFiltersValue } from './OrderControls';
import { ordersApi } from './orders.api';
import { useOrderResource } from './useOrderResource';

export function useOrderList(scope: 'staff' | 'customer') {
  const [filters, setFilters] = useState(initialOrderFilters);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const { from, to, status } = filters;
  const invalidDates = Boolean(from && to && from > to);
  const load = useCallback((_: () => boolean, signal: AbortSignal) =>
    ordersApi.list(scope, { page, status: status || undefined, from, to, search }, signal),
  [scope, page, status, from, to, search]);
  const resource = useOrderResource(invalidDates ? null : load);

  function changeFilters(value: OrderFiltersValue) {
    setPage(1);
    setFilters(value);
  }

  const changeSearch = useCallback((value: string) => {
    setSearch(value);
    setPage(1);
  }, []);

  return { ...resource, setPage, filters, changeFilters, invalidDates, search, changeSearch };
}
