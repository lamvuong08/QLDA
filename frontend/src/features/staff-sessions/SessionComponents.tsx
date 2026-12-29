import { useCallback, useEffect, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { Search } from 'lucide-react';
import { OrderLoadError, OrderLoading, OrderPagination } from '../orders/OrderControls';
import { displayOrderCode, formatOrderDate } from '../orders/orderPresentation';
import { normalizeOrderSearch, ordersApi } from '../orders/orders.api';
import type { OrderDetail, OrderItem } from '../orders/orders.api';
import { useOrderResource } from '../orders/useOrderResource';
import { OrderStatusBadge } from '../staff-orders/OrderList';
import { staffOrderPath } from '../staff-orders/routes';
import {
  confirmedPackageItems,
  extractStaffSessionEntries,
  orderPackageItems,
  packageTreatmentState,
  summarizePackageSessions,
  treatmentStateLabels,
  treatmentStateVariants,
} from './model';
import type { SessionSummary, TreatmentState } from './model';
import { staffSessionOrderPath, staffSessionsPath } from './routes';

export function TreatmentStateBadge({ state }: { state: TreatmentState }) {
  return <Badge variant={treatmentStateVariants[state]} label={treatmentStateLabels[state]} />;
}

export function CompactSessionProgress({ summaries, emptyLabel = 'Không áp dụng' }: {
  summaries: SessionSummary[]; emptyLabel?: string;
}) {
  if (summaries.length === 0) return <span className="so-na">{emptyLabel}</span>;
  const multi = summaries.length > 1;
  return (
    <div className="staff-session-cell">
      {summaries.map(summary => (
        <div key={summary.itemId} className="staff-session-mini" data-completed={summary.kind === 'progress' && summary.completed ? true : undefined}>
          {multi && <small className="staff-session-item-name">{summary.name}</small>}
          {summary.kind === 'missing' ? (
            <span className="so-na">Chưa có dữ liệu</span>
          ) : (
            <>
              <div className="staff-session-row-top">
                <strong className="staff-session-ratio">{summary.shortLabel}</strong>
                <span className={`staff-session-sub${summary.completed ? ' is-completed' : ''}`}>{summary.subLabel}</span>
              </div>
              <progress
                className={`staff-session-meter${summary.completed ? ' is-completed' : ''}`}
                max={summary.total}
                value={summary.meterValue}
                aria-label={`Tiến độ ${summary.name}: đã dùng ${summary.used} trên ${summary.total} buổi (${summary.subLabel})`}
              />
            </>
          )}
        </div>
      ))}
    </div>
  );
}

export function OrderTreatmentProgressSection({ order }: { order: OrderDetail }) {
  const packages = confirmedPackageItems(order);
  if (packages.length === 0) return null;

  return (
    <section className="staff-treatment-block" aria-labelledby="staff-order-treatment-heading">
      <div className="staff-treatment-header">
        <Heading level={3} id="staff-order-treatment-heading">Tiến độ liệu trình</Heading>
      </div>
      <div className="staff-treatment-cards">
        {packages.map(item => {
          const state = packageTreatmentState(item, order.status);
          const summary = summarizePackageSessions(item);
          return (
            <article key={item.id} className="staff-treatment-card" aria-label={`Tiến độ ${item.name}`}>
              <div className="staff-treatment-card-head">
                <strong>{item.name}</strong>
                <TreatmentStateBadge state={state} />
              </div>
              {summary.kind === 'progress' ? (
                <progress
                  className="staff-session-progress"
                  max={summary.total}
                  value={summary.meterValue}
                  aria-label={`Số buổi đã dùng của ${item.name}: ${summary.used} trên ${summary.total} buổi`}
                />
              ) : (
                <p className="staff-session-muted">Chưa có dữ liệu theo dõi số buổi từ máy chủ.</p>
              )}
              <dl className="staff-facts staff-treatment-facts">
                <div><dt>Tổng số buổi</dt><dd>{item.totalSessions} buổi</dd></div>
                {summary.kind === 'progress' && (
                  <>
                    <div><dt>Đã dùng</dt><dd>{summary.used} buổi</dd></div>
                    <div><dt>Đã đặt</dt><dd>{summary.booked} buổi</dd></div>
                    <div><dt>Còn có thể đặt</dt><dd>{summary.remaining} buổi</dd></div>
                  </>
                )}
                <div>
                  <dt>Ngày kích hoạt</dt>
                  <dd>{item.activatedAt ? <time dateTime={item.activatedAt}>{formatOrderDate(item.activatedAt)}</time> : '—'}</dd>
                </div>
                <div>
                  <dt>Ngày hết hạn</dt>
                  <dd>{item.expiresAt ? <time dateTime={item.expiresAt}>{formatOrderDate(item.expiresAt)}</time> : '—'}</dd>
                </div>
                <div><dt>Tình trạng gói</dt><dd>{treatmentStateLabels[state]}</dd></div>
              </dl>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function StaffSessionList() {
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const term = normalizeOrderSearch(query);

  useEffect(() => {
    if (term === search) return;
    const timer = window.setTimeout(() => {
      setSearch(term);
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [term, search]);

  const load = useCallback((_: () => boolean, signal: AbortSignal) =>
    ordersApi.list('staff', { page, status: 'CONFIRMED', search }, signal),
  [page, search]);
  const { state, retry } = useOrderResource(load);

  return (
    <>
      <p className="staff-session-lead">Theo dõi số buổi và tình trạng các gói liệu trình thuộc đơn hàng đã thanh toán.</p>
      <Stack direction="horizontal" className="staff-toolbar">
        <label className="staff-search">
          <span className="admin-sr-only">Tìm buổi liệu trình theo mã đơn, tên khách, email hoặc số điện thoại</span>
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            placeholder="Mã đơn, tên khách, email hoặc SĐT"
            maxLength={100}
            value={query}
            onChange={event => setQuery(event.target.value)}
          />
        </label>
      </Stack>

      {term !== search || state.status === 'loading' ? (
        <section className="staff-panel"><OrderLoading label="Đang tải buổi liệu trình…" /></section>
      ) : state.status === 'error' ? (
        <section className="staff-panel"><OrderLoadError error={state.error} onRetry={retry} buttonClass="staff-secondary" /></section>
      ) : (() => {
        const entries = extractStaffSessionEntries(state.data.items);
        const totalPages = Math.max(1, Math.ceil(state.data.total / state.data.limit));
        return (
          <>
            <section className="staff-panel staff-order-table" aria-label="Danh sách buổi liệu trình">
              <p className="staff-list-count" role="status">
                {state.data.total === 0
                  ? '0 đơn đã thanh toán'
                  : `Trang ${state.data.page}/${totalPages} · ${entries.length} hạng mục gói trên trang này (trong ${state.data.total} đơn đã thanh toán)`}
              </p>
              {entries.length > 0 ? (
                <table className="admin-table staff-session-table" role="table" aria-label="Buổi liệu trình">
                  <thead role="rowgroup"><tr role="row">
                    <th role="columnheader" scope="col">Mã đơn</th>
                    <th role="columnheader" scope="col">Khách hàng</th>
                    <th role="columnheader" scope="col">Gói liệu trình</th>
                    <th role="columnheader" scope="col">Số buổi</th>
                    <th role="columnheader" scope="col">Còn có thể đặt</th>
                    <th role="columnheader" scope="col">Tình trạng gói</th>
                    <th role="columnheader" scope="col">Thao tác</th>
                  </tr></thead>
                  <tbody role="rowgroup">
                    {entries.map(({ order, item, state: pkgState, summary }) => {
                      const code = displayOrderCode(order);
                      return (
                        <tr key={`${order.id}-${item.id}`} role="row">
                          <td role="cell" data-label="Mã đơn"><strong>{code}</strong></td>
                          <td role="cell" data-label="Khách hàng">
                            <div className="staff-session-customer">
                              <span>{order.customer.name}</span>
                              <small>{order.customer.phone ?? order.customer.email}</small>
                            </div>
                          </td>
                          <td role="cell" data-label="Gói liệu trình">
                            <div className="staff-session-pkg">
                              <strong>{item.name}</strong>
                              <small>{item.totalSessions} buổi · {item.minutes} phút/buổi</small>
                            </div>
                          </td>
                          <td role="cell" data-label="Số buổi"><CompactSessionProgress summaries={[summary]} /></td>
                          <td role="cell" data-label="Còn có thể đặt">
                            {summary.kind === 'progress'
                              ? <span>{summary.remaining} buổi <small className="staff-session-muted">(đã đặt {summary.booked})</small></span>
                              : <span className="staff-session-muted">Chưa có dữ liệu</span>}
                          </td>
                          <td role="cell" data-label="Tình trạng gói"><TreatmentStateBadge state={pkgState} /></td>
                          <td role="cell" data-label="Thao tác">
                            <Stack direction="horizontal" className="staff-row-actions">
                              <a href={staffSessionOrderPath(order.id)} aria-label={`Xem buổi liệu trình đơn ${code} của ${order.customer.name}`}>
                                Chi tiết buổi
                              </a>
                              <a href={staffOrderPath(order.id)} aria-label={`Xem đơn hàng ${code}`}>
                                Đơn hàng
                              </a>
                            </Stack>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : state.data.total === 0 ? (
                <p className="staff-empty" role="status">
                  {search ? 'Không tìm thấy đơn đã thanh toán phù hợp.' : 'Chưa có đơn hàng đã thanh toán.'}
                </p>
              ) : (
                <p className="staff-empty" role="status">
                  Trang này không có hạng mục gói liệu trình (các đơn trên trang là dịch vụ lẻ). Hãy chuyển trang bên dưới để xem thêm.
                </p>
              )}
            </section>
            <OrderPagination {...state.data} onPage={setPage} buttonClass="staff-secondary" label="Trang buổi liệu trình" />
          </>
        );
      })()}
    </>
  );
}

function PackageSessionCard({ order, item }: { order: OrderDetail; item: OrderItem }) {
  const pkgState = packageTreatmentState(item, order.status);
  const summary = summarizePackageSessions(item);
  const noteId = `session-complete-note-${item.id}`;

  return (
    <article className="staff-panel staff-detail staff-session-card" aria-labelledby={`session-pkg-${item.id}`}>
      <div className="staff-session-card-head">
        <div>
          <p className="staff-session-order-line">
            <strong>{displayOrderCode(order)}</strong> <span aria-hidden="true">·</span> <strong>{order.customer.name}</strong>
          </p>
          <p className="staff-session-muted">
            {order.customer.email}{order.customer.phone ? ` · ${order.customer.phone}` : ''}
          </p>
        </div>
        <TreatmentStateBadge state={pkgState} />
      </div>

      <div className="staff-session-pkg-heading">
        <Heading level={2} id={`session-pkg-${item.id}`}>{item.name}</Heading>
        <p className="staff-session-muted">
          {item.serviceName ? `Dịch vụ ${item.serviceName} · ` : ''}{item.totalSessions} buổi · {item.minutes} phút/buổi
        </p>
      </div>

      {summary.kind === 'progress' ? (
        <div className="staff-session-highlight">
          <p className="staff-session-headline">
            {summary.detailLabel} buổi <span aria-hidden="true">·</span> Còn có thể đặt {summary.remaining} buổi
          </p>
          <progress
            className="staff-session-progress"
            max={summary.total}
            value={summary.meterValue}
            aria-label={`Tiến độ ${item.name}: đã dùng ${summary.used} trên ${summary.total} buổi`}
          />
          <dl className="staff-facts staff-treatment-facts">
            <div><dt>Tổng số buổi</dt><dd>{summary.total} buổi</dd></div>
            <div><dt>Đã dùng</dt><dd>{summary.used} buổi</dd></div>
            <div><dt>Đã đặt</dt><dd>{summary.booked} buổi</dd></div>
            <div><dt>Còn có thể đặt</dt><dd>{summary.remaining} buổi</dd></div>
            <div><dt>Tình trạng gói</dt><dd>{treatmentStateLabels[pkgState]}</dd></div>
            {item.activatedAt && (
              <div><dt>Ngày kích hoạt</dt><dd><time dateTime={item.activatedAt}>{formatOrderDate(item.activatedAt)}</time></dd></div>
            )}
            {item.expiresAt && (
              <div><dt>Ngày hết hạn</dt><dd><time dateTime={item.expiresAt}>{formatOrderDate(item.expiresAt)}</time></dd></div>
            )}
          </dl>
        </div>
      ) : (
        <div className="staff-session-highlight">
          <p className="staff-session-muted" role="status">Chưa có dữ liệu theo dõi số buổi từ máy chủ.</p>
          <dl className="staff-facts staff-treatment-facts">
            <div><dt>Tổng số buổi</dt><dd>{item.totalSessions} buổi</dd></div>
            <div><dt>Tình trạng gói</dt><dd>{treatmentStateLabels[pkgState]}</dd></div>
          </dl>
        </div>
      )}

      <section className="staff-linked-appointments" aria-labelledby={`linked-appointments-${item.id}`}>
        <Heading level={3} id={`linked-appointments-${item.id}`} className="staff-linked-title">Lịch hẹn liên kết</Heading>
        <p className="staff-session-muted">Chưa có dữ liệu từ máy chủ.</p>
      </section>

      <div className="staff-session-confirm-box">
        <Button
          className="staff-primary"
          variant="primary"
          label="Xác nhận hoàn thành 1 buổi"
          isDisabled
          aria-describedby={noteId}
        />
        <p id={noteId} className="staff-session-api-note">
          Chức năng xác nhận hoàn thành buổi liệu trình đang chờ API máy chủ.
        </p>
      </div>
    </article>
  );
}

export function StaffSessionOrderDetail({ order }: { order: OrderDetail }) {
  const code = displayOrderCode(order);

  if (order.status !== 'CONFIRMED') {
    const allPackages = orderPackageItems(order);
    return (
      <section className="staff-panel staff-detail" aria-label="Trạng thái đơn hàng">
        <Heading level={2}>Đơn {code} chưa thanh toán</Heading>
        <OrderStatusBadge status={order.status} />
        <p>
          {order.status === 'PENDING'
            ? 'Đơn hàng đang chờ thanh toán nên gói liệu trình chưa được kích hoạt và chưa thể theo dõi buổi liệu trình.'
            : 'Đơn hàng đã hủy nên không có buổi liệu trình hoạt động.'}
        </p>
        {allPackages.length > 0 && (
          <p className="staff-session-muted">Gói trong đơn: {allPackages.map(item => item.name).join(', ')}</p>
        )}
        <Stack direction="horizontal" className="staff-actions">
          {order.status === 'PENDING' && (
            <Button className="staff-primary" variant="primary" label="Xác nhận thu tiền" href={staffOrderPath(order.id, 'thanh-toan')} />
          )}
          <Button className="staff-secondary" label="Xem chi tiết đơn hàng" href={staffOrderPath(order.id)} />
          <Button className="staff-secondary" label="Về danh sách buổi liệu trình" href={staffSessionsPath} />
        </Stack>
      </section>
    );
  }

  const packages = confirmedPackageItems(order);
  if (packages.length === 0) {
    return (
      <section className="staff-panel staff-detail" aria-label="Đơn không có gói liệu trình">
        <Heading level={2}>Đơn {code}</Heading>
        <p role="status">Đơn hàng này không có hạng mục gói liệu trình (chỉ gồm dịch vụ lẻ).</p>
        <Stack direction="horizontal" className="staff-actions">
          <Button className="staff-secondary" label="Xem chi tiết đơn hàng" href={staffOrderPath(order.id)} />
          <Button className="staff-secondary" label="Về danh sách buổi liệu trình" href={staffSessionsPath} />
        </Stack>
      </section>
    );
  }

  return (
    <Stack className="staff-session-detail-stack">
      <p className="staff-session-lead">Chỉ cập nhật khi buổi liệu trình thực tế đã hoàn thành.</p>
      {packages.map(item => <PackageSessionCard key={item.id} order={order} item={item} />)}
      <Stack direction="horizontal" className="staff-actions">
        <Button className="staff-secondary" label="Xem chi tiết đơn hàng" href={staffOrderPath(order.id)} />
        <Button className="staff-secondary" label="Về danh sách buổi liệu trình" href={staffSessionsPath} />
      </Stack>
    </Stack>
  );
}
