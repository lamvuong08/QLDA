import { Button } from '@astryxdesign/core/Button';
import { Text } from '@astryxdesign/core/Text';
import { appointmentTabs } from './model';
import type { AppointmentTab } from './model';

type Props = { value: AppointmentTab; counts?: Record<AppointmentTab, number>; onChange: (tab: AppointmentTab) => void };

export function AppointmentTabs({ value, counts, onChange }: Props) {
  return <nav className="appointments-filters" aria-label="Lọc lịch hẹn theo trạng thái">
    {appointmentTabs.map(tab => <Button key={tab.id} className={`appointment-filter${value === tab.id ? ' is-selected' : ''}`} variant="ghost" label={`${tab.label}${counts ? ` (${counts[tab.id]})` : ''}`} aria-pressed={value === tab.id} aria-controls="appointments-list" onClick={() => onChange(tab.id)}>
      <Text className="appointment-filter-label">{tab.label}</Text><Text className="appointment-tab-count" aria-hidden="true">{counts ? counts[tab.id] : '–'}</Text>
    </Button>)}
  </nav>;
}
