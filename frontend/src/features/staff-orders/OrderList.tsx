import { useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Stack } from '@astryxdesign/core/Stack';
import { Banknote, Calendar, Eye, FileSpreadsheet, Plus, RotateCcw, Search, Sparkles, X } from 'lucide-react';
import { displayDate } from '../booking/model';
import { initialOrderFilters, OrderLoadError, OrderLoading, OrderPagination } from '../orders/OrderControls';
import type { OrderFiltersValue } from '../orders/OrderControls';
import { displayOrderCode, formatOrderDate, formatOrderPrice } from '../orders/orderPresentation';
import { normalizeOrderSearch, ordersApi, orderStatusLabels, paymentMethodLabels } from '../orders/orders.api';
import type { Order, OrderItem, OrderStatus } from '../orders/orders.api';
import { useOrderList } from '../orders/useOrderList';
import { useOrderResource } from '../orders/useOrderResource';
import { CompactSessionProgress } from '../staff-sessions/SessionComponents';
import { hasConfirmedPackage, orderListSessionSummaries } from '../staff-sessions/model';
import { staffSessionOrderPath } from '../staff-sessions/routes';
import { createStaffOrderPath, staffOrderPath } from './routes';

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={`so-status-badge so-status-${status.toLowerCase()}`}>
      <i aria-hidden="true" />
      <span>{orderStatusLabels[status]}</span>
    </span>
  );
}

function OrderPaymentMethod({ order }: { order: Order }) {
  const load = useCallback(() => ordersApi.detail(order.id), [order.id]);
  const { state, retry } = useOrderResource(order.status === 'CONFIRMED' ? load : null);
  if (order.status !== 'CONFIRMED') return <span className="so-na">—</span>;
  if (state.status === 'loading') return <span className="so-method-loading">Đang tải…</span>;
  if (state.status === 'error') {
    return (
      <button type="button" className="so-method-btn is-error" onClick={retry}>
        Thử lại
      </button>
    );
  }
  if (!state.data.payment) return <span className="so-na">Chưa ghi nhận</span>;
  return <span className="so-method-tag">{paymentMethodLabels[state.data.payment.method]}</span>;
}

function OrderDateInput({ label, value, min, max, onChange }: {
  label: string; value: string; min?: string; max?: string; onChange: (value: string) => void;
}) {
  const text = value ? displayDate(value) : 'dd/mm/yyyy';
  return (
    <label className="so-field">
      <span className="so-field-label">{label}</span>
      <span className={`so-date-box${value ? '' : ' is-empty'}`}>
        <span className="so-date-value" aria-hidden="true">{text}</span>
        <Calendar size={15} className="so-date-icon" aria-hidden="true" />
        <input
          type="date"
          lang="vi-VN"
          value={value}
          min={min || undefined}
          max={max || undefined}
          aria-label={label}
          onClick={event => {
            try { event.currentTarget.showPicker?.(); } catch { /* fallback to native focus */ }
          }}
          onChange={event => onChange(event.target.value)}
        />
      </span>
    </label>
  );
}

function OrderItemsCell({ items }: { items: OrderItem[] }) {
  if (items.length === 0) return <span className="so-na">Chưa có hạng mục</span>;
  const first = items[0];
  const extra = items.length - 1;
  const meta = first.packageId !== null
    ? `Gói liệu trình · ${first.minutes} phút/buổi`
    : `Dịch vụ lẻ · ${first.minutes} phút`;

  return (
    <div className="so-item-cell">
      <span className="so-item-name">
        {first.name}
        {extra > 0 && <em className="so-item-more">+{extra} mục</em>}
      </span>
      <small className="so-item-meta">{meta}</small>
    </div>
  );
}

const defaultOrderHref = (orderId: number) => staffOrderPath(orderId);
const defaultPaymentHref = (orderId: number) => staffOrderPath(orderId, 'thanh-toan');
const defaultSessionHref = (orderId: number) => staffSessionOrderPath(orderId);
const defaultSubtitle = 'Quản lý đơn bán gói liệu trình, xác nhận thu tiền tại quầy và theo dõi tiến độ sử dụng dịch vụ.';
const defaultEmptyHint = 'Bấm “Lập đơn bán gói” ở góc trên để tạo đơn gói liệu trình mới cho khách hàng.';

export function OrderList({
  orderHref = defaultOrderHref,
  onOpenOrder,
  refreshToken = 0,
  createHref = createStaffOrderPath,
  paymentHref = defaultPaymentHref,
  sessionHref = defaultSessionHref,
  subtitle = defaultSubtitle,
  emptyHint = defaultEmptyHint,
}: {
  orderHref?: (orderId: number) => string;
  onOpenOrder?: (orderId: number) => void;
  refreshToken?: number;
  createHref?: string | null;
  paymentHref?: ((orderId: number) => string) | null;
  sessionHref?: ((orderId: number) => string) | null;
  subtitle?: string;
  emptyHint?: string;
} = {}) {
  const { state, retry, filters, changeFilters, invalidDates, setPage, search, changeSearch } = useOrderList('staff');
  const lastRefresh = useRef(refreshToken);
  const [query, setQuery] = useState('');
  const term = normalizeOrderSearch(query);
  const hasActiveFilters = Boolean(query.trim() || filters.status || filters.from || filters.to);

  useEffect(() => {
    if (refreshToken !== lastRefresh.current) {
      lastRefresh.current = refreshToken;
      retry();
    }
  }, [refreshToken, retry]);

  function handleOrderLinkClick(event: MouseEvent<HTMLAnchorElement>, orderId: number) {
    if (!onOpenOrder) return;
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onOpenOrder(orderId);
  }

  useEffect(() => {
    if (term === search) return;
    const timer = window.setTimeout(() => changeSearch(term), 350);
    return () => window.clearTimeout(timer);
  }, [term, search, changeSearch]);

  function resetAllFilters() {
    setQuery('');
    changeSearch('');
    changeFilters(initialOrderFilters);
  }

  return (
    <div className="so-page">
      <div className="so-intro-bar">
        <p className="so-subtitle">{subtitle}</p>
        {createHref && (
          <a className="so-create-cta" href={createHref}>
            <Plus size={16} aria-hidden="true" />
            <span>Lập đơn bán gói</span>
          </a>
        )}
      </div>

      <form className="staff-panel so-filter-card" role="search" aria-label="Tìm kiếm và lọc đơn hàng" onSubmit={event => event.preventDefault()}>
        <label className="so-field so-field-search">
          <span className="so-field-label">Tìm kiếm đơn hàng</span>
          <span className="so-search-box">
            <Search size={16} className="so-search-icon" aria-hidden="true" />
            <input
              type="search"
              placeholder="Mã đơn, tên khách hàng, email hoặc SĐT..."
              maxLength={100}
              value={query}
              onChange={event => setQuery(event.target.value)}
            />
            {query && (
              <button type="button" className="so-clear-btn" aria-label="Xóa từ khóa tìm kiếm" onClick={() => setQuery('')}>
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </span>
        </label>

        <label className="so-field">
          <span className="so-field-label">Trạng thái thanh toán</span>
          <select
            className="so-select"
            value={filters.status}
            onChange={event => changeFilters({ ...filters, status: event.target.value as OrderFiltersValue['status'] })}
          >
            <option value="">Tất cả trạng thái</option>
            {Object.entries(orderStatusLabels).map(([status, label]) => (
              <option key={status} value={status}>{label}</option>
            ))}
          </select>
        </label>

        <OrderDateInput
          label="Từ ngày"
          value={filters.from}
          max={filters.to}
          onChange={from => changeFilters({ ...filters, from })}
        />

        <OrderDateInput
          label="Đến ngày"
          value={filters.to}
          min={filters.from}
          onChange={to => changeFilters({ ...filters, to })}
        />

        {hasActiveFilters && (
          <button type="button" className="so-reset-btn" onClick={resetAllFilters}>
            <RotateCcw size={14} aria-hidden="true" />
            <span>Xóa lọc</span>
          </button>
        )}
      </form>

      {invalidDates ? (
        <div className="staff-panel so-alert-box" role="alert">
          Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.
        </div>
      ) : term !== search || state.status === 'loading' ? (
        <section className="staff-panel so-state-panel" aria-live="polite">
          <OrderLoading label="Đang tải danh sách đơn hàng…" />
        </section>
      ) : state.status === 'error' ? (
        <section className="staff-panel so-state-panel">
          <OrderLoadError error={state.error} onRetry={retry} buttonClass="staff-secondary" />
        </section>
      ) : (
        <>
          <section className="staff-panel staff-order-table so-table-card" aria-label="Danh sách đơn hàng">
            <header className="so-table-header">
              <div className="so-table-heading">
                <strong>Danh sách đơn hàng</strong>
                <span className="so-total-pill" role="status">{state.data.total} đơn hàng</span>
              </div>
              {state.data.total > 0 && (
                <span className="so-page-meta">
                  Trang {state.data.page} / {Math.max(1, Math.ceil(state.data.total / state.data.limit))}
                </span>
              )}
            </header>

            {state.data.items.length > 0 ? (
              <div className="so-table-scroll">
                <table className="admin-table so-table" role="table" aria-label="Đơn hàng">
                  <thead role="rowgroup">
                    <tr role="row">
                      <th role="columnheader" scope="col">Mã đơn</th>
                      <th role="columnheader" scope="col">Khách hàng</th>
                      <th role="columnheader" scope="col">Hạng mục</th>
                      <th role="columnheader" scope="col">Tiến độ liệu trình</th>
                      <th role="columnheader" scope="col" className="so-col-money">Tổng tiền</th>
                      <th role="columnheader" scope="col">Ngày tạo</th>
                      <th role="columnheader" scope="col">Thanh toán</th>
                      <th role="columnheader" scope="col">Hình thức thanh toán</th>
                      <th role="columnheader" scope="col" className="so-col-actions">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody role="rowgroup">
                    {state.data.items.map(order => {
                      const code = displayOrderCode(order);
                      const hasSessions = hasConfirmedPackage(order);
                      const isPending = order.status === 'PENDING';
                      return (
                        <tr key={order.id} role="row">
                          <td role="cell" data-label="Mã đơn">
                            <a
                              className="so-code-link"
                              href={orderHref(order.id)}
                              title={`Mở chi tiết đơn ${code}`}
                              aria-haspopup={onOpenOrder ? 'dialog' : undefined}
                              onClick={event => handleOrderLinkClick(event, order.id)}
                            >
                              {code}
                            </a>
                          </td>
                          <td role="cell" data-label="Khách hàng">
                            <div className="so-customer-cell">
                              <strong className="so-customer-name">{order.customer.name}</strong>
                              <small className="so-customer-sub">{order.customer.phone ?? order.customer.email}</small>
                            </div>
                          </td>
                          <td role="cell" data-label="Hạng mục">
                            <OrderItemsCell items={order.items} />
                          </td>
                          <td role="cell" data-label="Tiến độ liệu trình">
                            <CompactSessionProgress summaries={orderListSessionSummaries(order)} />
                          </td>
                          <td role="cell" data-label="Tổng tiền" className="so-col-money">
                            <strong className="staff-price so-price">{formatOrderPrice(order.total)}</strong>
                          </td>
                          <td role="cell" data-label="Ngày tạo">
                            <time className="so-date-created" dateTime={order.createdAt}>
                              {formatOrderDate(order.createdAt)}
                            </time>
                          </td>
                          <td role="cell" data-label="Thanh toán">
                            <OrderStatusBadge status={order.status} />
                          </td>
                          <td role="cell" data-label="Hình thức thanh toán">
                            <OrderPaymentMethod order={order} />
                          </td>
                          <td role="cell" data-label="Thao tác" className="so-col-actions">
                            <Stack direction="horizontal" className="so-actions">
                              <a
                                className="so-action-btn"
                                href={orderHref(order.id)}
                                title={`Xem chi tiết đơn ${code}`}
                                aria-label={`Xem chi tiết ${code}`}
                                aria-haspopup={onOpenOrder ? 'dialog' : undefined}
                                onClick={event => handleOrderLinkClick(event, order.id)}
                              >
                                <Eye size={14} aria-hidden="true" />
                                <span>Chi tiết</span>
                              </a>
                              {hasSessions && sessionHref && (
                                <a
                                  className="so-action-btn so-action-sessions"
                                  href={sessionHref(order.id)}
                                  title={`Quản lý và theo dõi buổi liệu trình đơn ${code}`}
                                  aria-label={`Quản lý buổi liệu trình ${code}`}
                                >
                                  <Sparkles size={14} aria-hidden="true" />
                                  <span>Buổi liệu trình</span>
                                </a>
                              )}
                              {isPending && paymentHref && (
                                <a
                                  className="so-action-btn so-action-pay"
                                  href={paymentHref(order.id)}
                                  title={`Xác nhận thu tiền tại quầy cho đơn ${code}`}
                                  aria-label={`Xác nhận thu tiền ${code}`}
                                >
                                  <Banknote size={14} aria-hidden="true" />
                                  <span>Thu tiền</span>
                                </a>
                              )}
                            </Stack>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="so-empty-state" role="status">
                <span className="so-empty-icon" aria-hidden="true">
                  <FileSpreadsheet size={20} />
                </span>
                <strong>{hasActiveFilters ? 'Không tìm thấy đơn hàng phù hợp' : 'Chưa có đơn hàng nào'}</strong>
                <p>
                  {hasActiveFilters
                    ? 'Hãy thử điều chỉnh từ khóa tìm kiếm, trạng thái thanh toán hoặc khoảng thời gian.'
                    : emptyHint}
                </p>
                {hasActiveFilters && (
                  <Button className="staff-secondary" label="Xóa bộ lọc" onClick={resetAllFilters} />
                )}
              </div>
            )}
          </section>
          <OrderPagination {...state.data} onPage={setPage} buttonClass="staff-secondary" label="Trang đơn hàng" />
        </>
      )}
    </div>
  );
}
