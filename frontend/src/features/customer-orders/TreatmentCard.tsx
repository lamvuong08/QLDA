import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { formatOrderDate } from '../orders/orderPresentation';
import type { OrderItem } from '../orders/orders.api';
import { treatmentState } from './model';
import type { TreatmentProgress } from './model';
import { customerOrderPath, treatmentAnchor } from './routes';

const labels = { active: 'Đã kích hoạt', inactive: 'Chưa kích hoạt', expired: 'Đã hết hạn' };

export function TreatmentCard({ item, orderId, progress = null }: {
  item: OrderItem; orderId: number; progress?: TreatmentProgress | null;
}) {
  const state = treatmentState(item, 'CONFIRMED');
  const anchor = treatmentAnchor(item.id);
  return (
    <article id={anchor} className="customer-order-card customer-treatment-card" aria-labelledby={`${anchor}-title`} tabIndex={-1}>
      <Heading level={2} id={`${anchor}-title`} className="customer-order-card-title">{item.name}</Heading>
      <Badge className="customer-order-badge treatment-badge" variant={state === 'active' ? 'success' : 'neutral'} label={labels[state]} />
      <p className="customer-treatment-used">Tổng số buổi {item.totalSessions}</p>
      {item.activatedAt && <p>Kích hoạt <time dateTime={item.activatedAt}>{formatOrderDate(item.activatedAt)}</time></p>}
      {item.expiresAt && <p>Hết hạn <time dateTime={item.expiresAt}>{formatOrderDate(item.expiresAt)}</time></p>}
      <p className="customer-treatment-remaining">{progress
        ? `Đã dùng ${progress.usedSessions} buổi · Còn lại ${progress.remainingSessions} buổi`
        : 'Chưa có dữ liệu số buổi đã dùng và còn lại.'}</p>
      <Button className="spa-button customer-order-secondary" label="Xem đơn mua gói" variant="secondary" href={customerOrderPath(orderId)} />
    </article>
  );
}
