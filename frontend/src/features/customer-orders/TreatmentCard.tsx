import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { formatOrderDate } from '../orders/orderPresentation';
import type { OrderItem } from '../orders/orders.api';
import { treatmentState } from './model';
import { customerOrderPath, treatmentAnchor } from './routes';

const labels = { active: 'Đã kích hoạt', inactive: 'Chưa kích hoạt', expired: 'Đã hết hạn', exhausted: 'Không còn buổi để đặt' };

export function TreatmentCard({ item, orderId }: { item: OrderItem; orderId: number }) {
  const state = treatmentState(item, 'CONFIRMED');
  const anchor = treatmentAnchor(item.id);
  const { progress } = item;
  return (
    <article id={anchor} className="customer-order-card customer-treatment-card" aria-labelledby={`${anchor}-title`} tabIndex={-1}>
      <Heading level={2} id={`${anchor}-title`} className="customer-order-card-title">{item.name}</Heading>
      <Badge className="customer-order-badge treatment-badge" variant={state === 'active' ? 'success' : 'neutral'} label={labels[state]} />
      {item.serviceName && <p className="customer-order-muted">Dịch vụ {item.serviceName}</p>}
      <p className="customer-treatment-used">Tổng số buổi {item.totalSessions}</p>
      {item.activatedAt && <p>Kích hoạt <time dateTime={item.activatedAt}>{formatOrderDate(item.activatedAt)}</time></p>}
      {item.expiresAt && <p>Hết hạn <time dateTime={item.expiresAt}>{formatOrderDate(item.expiresAt)}</time></p>}
      {progress ? <>
        <progress className="customer-treatment-progress" max={item.totalSessions} value={progress.usedSessions}
          aria-label={`Số buổi đã sử dụng của ${item.name}`} />
        <p className="customer-treatment-remaining">Đã sử dụng {progress.usedSessions} buổi · Đã đặt {progress.bookedSessions} buổi · Còn có thể đặt {progress.remainingSessions} buổi</p>
      </> : <p className="customer-treatment-remaining">Chưa có dữ liệu theo dõi số buổi.</p>}
      <Button className="spa-button customer-order-secondary" label="Xem đơn mua gói" variant="secondary" href={customerOrderPath(orderId)} />
    </article>
  );
}
