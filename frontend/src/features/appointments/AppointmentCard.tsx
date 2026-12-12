import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { CalendarDays, Clock3, UserRound, ArrowUpRight } from 'lucide-react';
import { AppointmentStatusBadge } from './AppointmentStatusBadge';
import { appointmentHref, calendarDate, canCancelAppointment, displayAppointmentDate } from './model';
import type { Appointment } from './model';

export function AppointmentCard({ item, onCancel }: { item: Appointment; onCancel: (item: Appointment) => void }) {
  const date = calendarDate(item.date);
  return <Stack as="article" className="appointment-card" aria-labelledby={`appointment-${item.id}`}>
    <Stack className="appointment-calendar" aria-hidden="true"><Text className="appointment-calendar-day">{date.day}</Text><Text className="appointment-calendar-month">{date.monthYear}</Text></Stack>
    <Stack className="appointment-information">
      <Text as="p" className="appointment-code">Mã lịch hẹn · {item.id}</Text>
      <Heading level={2} id={`appointment-${item.id}`} className="appointment-service"><a href={appointmentHref(item.id)}>{item.service}</a></Heading>
      <Stack className="appointment-metadata">
        <Text className="appointment-meta"><Icon icon={CalendarDays} size="sm" /><time dateTime={`${item.date}T${item.time}:00+07:00`}>{displayAppointmentDate(item.date)} · {item.time}{item.endTime ? ` – ${item.endTime}` : ''}</time></Text>
        {item.durationMinutes !== undefined && <Text className="appointment-meta"><Icon icon={Clock3} size="sm" />{item.durationMinutes} phút</Text>}
        {item.staffName && <Text className="appointment-meta"><Icon icon={UserRound} size="sm" />{item.staffName}{item.roomName ? ` · ${item.roomName}` : ''}</Text>}
      </Stack>
      {item.price && <Text as="p" className="appointment-price">{item.price}</Text>}
    </Stack>
    <Stack className="appointment-card-aside">
      <AppointmentStatusBadge status={item.status} />
      <Stack className="appointment-card-actions">
        <Button className="spa-button appointment-view" label="Xem chi tiết" icon={<Icon icon={ArrowUpRight} size="sm" />} href={appointmentHref(item.id)} />
        {canCancelAppointment(item) && <Button className="appointment-cancel" variant="ghost" label="Hủy lịch hẹn" onClick={() => onCancel(item)} />}
      </Stack>
    </Stack>
  </Stack>;
}
