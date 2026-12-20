import { Badge } from '@astryxdesign/core/Badge';
import { appointmentStatuses } from './model';
import type { AppointmentStatus } from './model';

export function AppointmentStatusBadge({ status }: { status: AppointmentStatus }) {
  const { label, tone } = appointmentStatuses[status];
  return <Badge className={`appointment-status appointment-status-${tone}`} label={label} />;
}
