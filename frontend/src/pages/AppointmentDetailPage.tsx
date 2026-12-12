import { useState } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { AppointmentsLayout } from '../layouts/AppointmentsLayout';
import { AppointmentStatusBadge } from '../features/appointments/AppointmentStatusBadge';
import { CancelAppointmentDialog } from '../features/appointments/CancelAppointmentDialog';
import { createAppointmentExamples } from '../features/appointments/data';
import { canCancelAppointment, displayAppointmentDate } from '../features/appointments/model';
import type { Appointment } from '../features/appointments/model';

export function AppointmentDetailPage({ id }: { id: string }) {
  const [items] = useState(createAppointmentExamples);
  const item = items.find(appointment => appointment.id === id);
  const [cancelItem, setCancelItem] = useState<Appointment | null>(null);
  return <AppointmentsLayout detail title="Chi tiết lịch hẹn" subtitle={item ? `Mã lịch hẹn ${item.id}` : 'Không tìm thấy lịch hẹn'} mobileSubtitle={item?.id ?? 'Không tìm thấy lịch hẹn'}>
    {item ? <Stack as="section" className="appointment-detail-card" aria-label="Thông tin lịch hẹn">
      <AppointmentStatusBadge status={item.status} />
      <Heading level={2} className="appointment-detail-title">{item.service}</Heading>
      <Text as="p" className="appointment-detail-date">{displayAppointmentDate(item.date)} · {item.time}{item.endTime ? ` – ${item.endTime}` : ''}{item.durationMinutes !== undefined ? ` · ${item.durationMinutes} phút` : ''}</Text>
      {item.staffName && <Text as="p" className="appointment-detail-location">{item.staffName}{item.roomName ? ` · ${item.roomName}` : ''}</Text>}
      {item.price && <Text as="p" className="appointment-detail-price">{item.price}</Text>}
      <Stack className="appointment-detail-actions">
        {canCancelAppointment(item) && <Button className="appointment-cancel" variant="ghost" label="Hủy lịch hẹn" onClick={() => setCancelItem(item)} />}
        <Button className="spa-button" label="Về lịch của tôi" href="/lich-hen" />
      </Stack>
    </Stack> : <Stack className="appointment-detail-card"><Heading level={2} className="appointments-state-title">Lịch hẹn không tồn tại</Heading><Text as="p">Vui lòng chọn một lịch hẹn trong danh sách.</Text><Button className="spa-button" label="Về lịch của tôi" href="/lich-hen" /></Stack>}
    <CancelAppointmentDialog item={cancelItem} onClose={() => setCancelItem(null)} />
  </AppointmentsLayout>;
}
