import { useEffect, useRef, useState } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { CalendarX2 } from 'lucide-react';
import { canCancelAppointment, displayAppointmentDate } from './model';
import type { Appointment } from './model';

export function CancelAppointmentDialog({ item, onClose }: { item: Appointment | null; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const keepButtonRef = useRef<HTMLButtonElement>(null);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    setUnavailable(false);
    if (item && !dialogRef.current?.open) {
      dialogRef.current?.showModal();
      keepButtonRef.current?.focus();
    }
    if (!item && dialogRef.current?.open) dialogRef.current.close();
  }, [item]);
  return <dialog ref={dialogRef} className="appointment-cancel-dialog" aria-labelledby="cancel-appointment-title" aria-describedby="cancel-appointment-description" onClose={onClose} onClick={event => { if (event.target === event.currentTarget) dialogRef.current?.close(); }}>
    {item && <Stack className="appointment-dialog-content">
      <Stack className="appointment-dialog-icon"><Icon icon={CalendarX2} size="lg" /></Stack>
      <Heading level={2} id="cancel-appointment-title">Hủy lịch hẹn này?</Heading>
      <Text as="p" id="cancel-appointment-description">Bạn muốn hủy lịch hẹn {item.id} — {item.service}, vào {displayAppointmentDate(item.date)} lúc {item.time}?</Text>
      {unavailable && <Text as="p" className="appointment-cancel-feedback" role="alert">Hiện chưa thể hủy lịch trực tuyến. Vui lòng liên hệ An Mộc Spa để được hỗ trợ. Lịch hẹn của bạn vẫn được giữ nguyên.</Text>}
      <Stack className="appointment-dialog-actions">
        <Button ref={keepButtonRef} className="spa-button" label={unavailable ? 'Đóng' : 'Giữ lịch hẹn'} onClick={() => dialogRef.current?.close()} />
        {!unavailable && <Button className="appointment-cancel" variant="ghost" label="Xác nhận hủy" isDisabled={!canCancelAppointment(item)} onClick={() => { if (canCancelAppointment(item)) setUnavailable(true); }} />}
      </Stack>
    </Stack>}
  </dialog>;
}
