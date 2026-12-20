import { useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { listBookableServices } from '../booking/booking.api';
import { linkedBookingHref, treatmentProgress, treatmentState } from './model';
import type { CustomerOrder } from './model';
import { treatmentAnchor } from './routes';

const treatmentLabels = {
  active: 'Đang sử dụng', inactive: 'Chưa kích hoạt', expired: 'Đã hết hạn', exhausted: 'Đã hết số buổi',
} as const;

export function TreatmentCard({ order }: { order: CustomerOrder }) {
  const [booking, setBooking] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const state = treatmentState(order);
  const { total, used, booked, remaining } = treatmentProgress(order.totalSessions, order.tracking?.usedSessions ?? 0, order.tracking?.bookedSessions ?? 0);
  const anchor = treatmentAnchor(order.id);

  async function bookNext() {
    if (booking || treatmentState(order) !== 'active' || !order.linkedService) return;
    setBooking(true);
    setBookingError('');
    try {
      const href = linkedBookingHref(order.linkedService, await listBookableServices());
      if (treatmentState(order) !== 'active') {
        setBookingError('Gói liệu trình không còn đủ điều kiện đặt buổi.');
      } else if (href) {
        window.location.assign(href);
        return;
      } else {
        setBookingError('Dịch vụ của gói hiện tạm ngừng nhận đặt lịch.');
      }
    } catch {
      setBookingError('Chưa tải được dịch vụ liên kết. Vui lòng thử lại.');
    }
    setBooking(false);
  }

  return (
    <article id={anchor} className="customer-order-card customer-treatment-card" aria-labelledby={`${anchor}-title`} tabIndex={-1}>
      <Heading level={2} id={`${anchor}-title`} className="customer-order-card-title">{order.packageName} {total} buổi</Heading>
      <Badge className="customer-order-badge treatment-badge" variant={state === 'active' ? 'success' : 'neutral'} label={treatmentLabels[state]} />
      <p className="customer-treatment-used">{used} / {total} buổi đã dùng</p>
      <progress className="customer-treatment-progress" max={total || 1} value={used} aria-label={`Tiến độ ${order.packageName}`} aria-valuetext={`${used} / ${total} buổi đã dùng`} />
      <p className="customer-treatment-remaining">Còn lại {remaining} buổi{booked > 0 && ` · ${booked} buổi đã đặt lịch`}</p>
      {order.tracking?.expiresAt && <p className="customer-order-muted">Hạn sử dụng đến {new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(order.tracking.expiresAt))}</p>}
      <Button className="spa-button customer-treatment-book" label={booking ? 'Đang tải dịch vụ…' : 'Đặt buổi tiếp theo'} variant="primary"
        isDisabled={state !== 'active' || !order.linkedService || booking} onClick={() => void bookNext()} />
      {state === 'active' && !order.linkedService && <p>Dịch vụ liên kết chưa có thông tin đặt lịch.</p>}
      {bookingError && <p role="alert" className="customer-order-error">{bookingError}</p>}
    </article>
  );
}
