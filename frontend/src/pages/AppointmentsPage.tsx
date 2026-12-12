import { useState } from 'react';
import { Text } from '@astryxdesign/core/Text';
import { AppointmentsLayout } from '../layouts/AppointmentsLayout';
import { AppointmentTabs } from '../features/appointments/AppointmentTabs';
import { AppointmentListState } from '../features/appointments/AppointmentListState';
import { CancelAppointmentDialog } from '../features/appointments/CancelAppointmentDialog';
import { useAppointments } from '../features/appointments/useAppointments';
import { appointmentCounts, appointmentTabs, appointmentsForTab } from '../features/appointments/model';
import type { Appointment, AppointmentLoader, AppointmentTab } from '../features/appointments/model';
export { AppointmentDetailPage } from './AppointmentDetailPage';

export function AppointmentsPage({ loader }: { loader?: AppointmentLoader } = {}) {
  const [tab, setTab] = useState<AppointmentTab>('upcoming');
  const [cancelItem, setCancelItem] = useState<Appointment | null>(null);
  const { state, reload } = useAppointments(loader);
  const counts = state.status === 'ready' ? appointmentCounts(state.items) : undefined;
  const visibleCount = state.status === 'ready' ? appointmentsForTab(state.items, tab).length : 0;
  return <AppointmentsLayout title="Lịch hẹn của tôi" subtitle="Theo dõi và quản lý các lịch hẹn chăm sóc của bạn tại An Mộc Spa." newBooking>
    <AppointmentTabs value={tab} counts={counts} onChange={setTab} />
    {state.status === 'ready' && <Text as="p" className="appointments-result-count" role="status">{visibleCount} lịch hẹn · {appointmentTabs.find(item => item.id === tab)!.label}</Text>}
    <AppointmentListState state={state} tab={tab} onCancel={setCancelItem} onRetry={reload} />
    <CancelAppointmentDialog item={cancelItem} onClose={() => setCancelItem(null)} />
  </AppointmentsLayout>;
}
