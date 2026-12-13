import { useEffect, useRef, useState } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { CalendarX2 } from 'lucide-react';
import { ApiError } from '../../services/apiClient';
import { cancelAppointment, cancellationErrorMessage } from './data';
import { canCancelAppointment, displayAppointmentDate } from './model';
import type { Appointment } from './model';

export function CancelAppointmentDialog({ item, onClose, onCancelled }: {
  item: Appointment | null;
  onClose: () => void;
  onCancelled: (item: Appointment) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const keepButtonRef = useRef<HTMLButtonElement>(null);
  const submitting = useRef(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<{ message: string; retryable: boolean } | null>(null);

  useEffect(() => {
    setFailure(null);
    if (item && !dialogRef.current?.open) {
      dialogRef.current?.showModal();
      keepButtonRef.current?.focus();
    }
    if (!item && dialogRef.current?.open) dialogRef.current.close();
  }, [item]);

  async function confirm() {
    if (!item || submitting.current || !canCancelAppointment(item) || failure?.retryable === false) return;
    submitting.current = true;
    setPending(true);
    setFailure(null);
    try {
      onCancelled(await cancelAppointment(item.id));
    } catch (error) {
      const retryable = !(error instanceof ApiError
        && (error.code === 'CANCELLATION_NOT_ALLOWED' || error.status === 401 || error.status === 404 || error.code.startsWith('CSRF_')));
      setFailure({ message: cancellationErrorMessage(error), retryable });
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return <dialog ref={dialogRef} className="appointment-cancel-dialog" aria-labelledby="cancel-appointment-title"
    aria-describedby="cancel-appointment-description" aria-busy={pending} onClose={onClose}
    onCancel={event => { if (submitting.current) event.preventDefault(); }}
    onClick={event => { if (!submitting.current && event.target === event.currentTarget) dialogRef.current?.close(); }}>
    {item && <Stack className="appointment-dialog-content">
      <Stack className="appointment-dialog-icon"><Icon icon={CalendarX2} size="lg" /></Stack>
      <Heading level={2} id="cancel-appointment-title">Hủy lịch hẹn này?</Heading>
      <Text as="p" id="cancel-appointment-description">Bạn muốn hủy lịch hẹn {item.code} — {item.service}, vào {displayAppointmentDate(item.date)} lúc {item.time}?</Text>
      {failure && <Text as="p" className="appointment-cancel-feedback" role="alert">{failure.message}</Text>}
      <Stack className="appointment-dialog-actions">
        <Button ref={keepButtonRef} className="spa-button" label={failure?.retryable === false ? 'Đóng' : 'Giữ lịch hẹn'} isDisabled={pending} onClick={() => dialogRef.current?.close()} />
        {failure?.retryable !== false && <Button className="appointment-cancel" variant="ghost" label={pending ? 'Đang hủy lịch…' : 'Xác nhận hủy'} isDisabled={pending || !canCancelAppointment(item)} onClick={() => void confirm()} />}
      </Stack>
    </Stack>}
  </dialog>;
}
