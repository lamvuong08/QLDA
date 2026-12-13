import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { CalendarDays, CircleAlert } from 'lucide-react';
import { AppointmentCard } from './AppointmentCard';
import { appointmentsForTab } from './model';
import type { Appointment, AppointmentsState, AppointmentTab } from './model';

const emptyMessages = {
  upcoming: { title: 'Bạn chưa có lịch hẹn sắp tới', description: 'Dành một khoảng thời gian chăm sóc bản thân tại An Mộc Spa.' },
  completed: { title: 'Chưa có lịch hẹn đã kết thúc', description: 'Các lịch đã hoàn thành hoặc khách không đến sẽ hiển thị tại đây.' },
  cancelled: { title: 'Chưa có lịch hẹn đã hủy', description: 'Các lịch hẹn bạn đã hủy sẽ được hiển thị tại đây.' },
};
type Props = { state: AppointmentsState; tab: AppointmentTab; onCancel: (item: Appointment) => void; onRetry: () => void };

export function AppointmentListState({ state, tab, onCancel, onRetry }: Props) {
  if (state.status === 'loading') return <Stack id="appointments-list" className="appointments-state appointment-loading" role="status" aria-label="Đang tải lịch hẹn" aria-busy="true">
    <Stack className="appointment-skeleton" aria-hidden="true">
      <Skeleton width="5rem" height="6rem" radius={3} />
      <Stack className="appointment-skeleton-lines"><Skeleton width="40%" height=".875rem" /><Skeleton width="75%" height="1.5rem" /><Skeleton width="90%" height="1rem" /><Skeleton width="60%" height="1rem" /></Stack>
      <Stack className="appointment-skeleton-actions"><Skeleton width="7rem" height="1.75rem" radius="rounded" /><Skeleton width="9rem" height="2.75rem" /><Skeleton width="9rem" height="2.75rem" /></Stack>
    </Stack>
  </Stack>;
  if (state.status === 'error') return <Stack id="appointments-list" className="appointments-state" role="alert">
    <Stack className="appointments-state-icon"><Icon icon={CircleAlert} size="lg" /></Stack>
    <Heading level={2} className="appointments-state-title">Chưa tải được lịch hẹn</Heading>
    <Text as="p" className="appointments-state-description">Vui lòng kiểm tra kết nối và thử lại sau ít phút.</Text>
    <Button className="spa-button" label="Thử lại" onClick={onRetry} />
  </Stack>;
  const items = appointmentsForTab(state.items, tab);
  if (!items.length) return <Stack id="appointments-list" className="appointments-state" role="status">
    <Stack className="appointments-state-icon"><Icon icon={CalendarDays} size="lg" /></Stack>
    <Heading level={2} className="appointments-state-title">{emptyMessages[tab].title}</Heading>
    <Text as="p" className="appointments-state-description">{emptyMessages[tab].description}</Text>
    {tab === 'upcoming' && <Button className="spa-button" label="Đặt lịch ngay" href="/dat-lich" />}
  </Stack>;
  return <Stack id="appointments-list" className="appointments-list" as="section" aria-label="Danh sách lịch hẹn">
    {items.map(item => <AppointmentCard item={item} key={item.id} onCancel={onCancel} />)}
  </Stack>;
}
