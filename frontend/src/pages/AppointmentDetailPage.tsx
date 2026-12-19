import { useEffect, useState } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { AppointmentsLayout } from '../layouts/AppointmentsLayout';
import { AppointmentStatusBadge } from '../features/appointments/AppointmentStatusBadge';
import { CancelAppointmentDialog } from '../features/appointments/CancelAppointmentDialog';
import { loadAppointment } from '../features/appointments/data';
import { canCancelAppointment, displayAppointmentDate } from '../features/appointments/model';
import type { Appointment } from '../features/appointments/model';
import { ApiError } from '../services/apiClient';

type DetailState = { status: 'loading' | 'missing' | 'error' } | { status: 'ready'; item: Appointment };

export function AppointmentDetailPage({ id }: { id: string }) {
  const [state, setState] = useState<DetailState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [cancelItem, setCancelItem] = useState<Appointment | null>(null);
  const [cancelled, setCancelled] = useState(false);

  useEffect(() => {
    let active = true;
    setState({ status: 'loading' });
    setCancelled(false);
    void loadAppointment(id).then(item => {
      if (active) setState({ status: 'ready', item });
    }).catch(error => {
      if (active) setState({ status: error instanceof ApiError && error.status === 404 ? 'missing' : 'error' });
    });
    return () => { active = false; };
  }, [id, attempt]);

  const item = state.status === 'ready' ? state.item : undefined;
  const subtitle = item ? `Mã lịch hẹn ${item.code}` : 'Xem thông tin lịch hẹn của bạn.';
  return <AppointmentsLayout detail title="Chi tiết lịch hẹn" subtitle={subtitle} mobileSubtitle={item?.code ?? subtitle}>
    {item && <Stack as="section" className="appointment-detail-card" aria-label="Thông tin lịch hẹn">
      <AppointmentStatusBadge status={item.status} />
      <Heading level={2} className="appointment-detail-title">{item.service}</Heading>
      <Text as="p" className="appointment-detail-date">{displayAppointmentDate(item.date)} · {item.time}{item.endTime ? ` – ${item.endTime}` : ''}{item.durationMinutes !== undefined ? ` · ${item.durationMinutes} phút` : ''}</Text>
      {item.staffName && <Text as="p" className="appointment-detail-location">{item.staffName}</Text>}
      {item.price && <Text as="p" className="appointment-detail-price">{item.price}</Text>}
      {cancelled && <Text as="p" role="status">Đã hủy lịch hẹn.</Text>}
      <Stack className="appointment-detail-actions">
        {canCancelAppointment(item) && <Button className="appointment-cancel" variant="ghost" label="Hủy lịch hẹn" onClick={() => setCancelItem(item)} />}
        <Button className="spa-button" label="Về lịch của tôi" href="/lich-hen" />
      </Stack>
    </Stack>}
    {state.status === 'loading' && <Text as="p" role="status">Đang tải lịch hẹn…</Text>}
    {state.status === 'missing' && <Stack className="appointment-detail-card">
      <Heading level={2} className="appointments-state-title">Không tìm thấy lịch hẹn</Heading>
      <Button className="spa-button" label="Về lịch của tôi" href="/lich-hen" />
    </Stack>}
    {state.status === 'error' && <Stack className="appointment-detail-card" role="alert">
      <Heading level={2} className="appointments-state-title">Chưa tải được lịch hẹn</Heading>
      <Button className="spa-button" label="Thử lại" onClick={() => setAttempt(value => value + 1)} />
    </Stack>}
    <CancelAppointmentDialog item={cancelItem} onClose={() => setCancelItem(null)} onCancelled={updated => {
      setState({ status: 'ready', item: updated });
      setCancelItem(null);
      setCancelled(true);
    }} />
  </AppointmentsLayout>;
}
