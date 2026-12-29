import { formatOrderDate, formatOrderPrice } from './orderPresentation';
import type { OrderItem } from './orders.api';

export function OrderItems({ items, compact = false, showTreatmentMeta = true }: {
  items: OrderItem[]; compact?: boolean; showTreatmentMeta?: boolean;
}) {
  if (!items.length) return <p>Đơn hàng chưa có hạng mục.</p>;
  return <ul className="order-items" aria-label="Hạng mục đơn hàng">
    {items.map(item => (
      <li key={item.id}>
        <strong>{item.name}</strong>
        {compact ? (
          <>
            <p>{item.packageId === null ? `${item.minutes} phút` : `${item.totalSessions} buổi · ${item.minutes} phút/buổi`}</p>
            <p>{formatOrderPrice(item.unitPrice)}</p>
          </>
        ) : (
          <>
            <p>Số lượng 1 · {item.totalSessions} buổi · {item.minutes} phút/buổi</p>
            <p>Đơn giá {formatOrderPrice(item.unitPrice)} · Thành tiền {formatOrderPrice(item.unitPrice)}</p>
          </>
        )}
        {item.packageId !== null && item.serviceName && <p>Dịch vụ {item.serviceName}</p>}
        {showTreatmentMeta && item.packageId !== null && item.activatedAt && item.progress && (
          <p>Đã sử dụng {item.progress.usedSessions} buổi · Đã đặt {item.progress.bookedSessions} buổi · Còn có thể đặt {item.progress.remainingSessions} buổi</p>
        )}
        {showTreatmentMeta && item.packageId !== null && item.activatedAt && <p>Kích hoạt <time dateTime={item.activatedAt}>{formatOrderDate(item.activatedAt)}</time></p>}
        {showTreatmentMeta && item.packageId !== null && item.expiresAt && <p>Hết hạn <time dateTime={item.expiresAt}>{formatOrderDate(item.expiresAt)}</time></p>}
      </li>
    ))}
  </ul>;
}
