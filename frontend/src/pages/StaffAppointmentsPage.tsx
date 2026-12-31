import { useRef } from 'react';
import { Text } from '@astryxdesign/core/Text';
import { CalendarDays, List } from 'lucide-react';
import type { AccountUser } from '../features/auth/auth.api';
import { AppointmentCalendar } from '../features/staff-appointments/AppointmentCalendar';
import { AppointmentList } from '../features/staff-appointments/AppointmentList';
import { AppointmentDetailDialog, LoadState } from '../features/staff-appointments/StaffAppointmentParts';
import { useAppointmentWorkspace } from '../features/staff-appointments/useStaffAppointments';
import { StaffLayout } from '../layouts/StaffLayout';
import '../styles/staff-appointments.css';

export default function StaffAppointmentsPage({ user }: { user: AccountUser }) {
  const fallback = useRef<HTMLElement | null>(null);
  const {
    today,
    view,
    setView,
    mode,
    setMode,
    date,
    setDate,
    range,
    rangeError,
    changeRange,
    preset,
    filters,
    setFilters,
    selected,
    setSelected,
    state,
    reload,
    refresh,
    scopedItems,
    listItems,
  } = useAppointmentWorkspace();

  return (
    <StaffLayout title="Lịch hẹn" staffName={user.ho_ten} activeItem="appointments">
      <div className="sa-page">
        <Text as="p" className="sa-subtitle">
          Theo dõi và xử lý lịch hẹn khách hàng theo khung giờ hoặc danh sách được phân công.
        </Text>

        <div className="sa-topbar">
          <div className="sa-segmented" role="group" aria-label="Kiểu hiển thị">
            <button type="button" aria-pressed={view === 'calendar'} onClick={() => setView('calendar')}>
              <CalendarDays size={16} aria-hidden="true" /><span>Lịch</span>
            </button>
            <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}>
              <List size={16} aria-hidden="true" /><span>Danh sách</span>
            </button>
          </div>
        </div>

        <LoadState loading={state.status === 'loading'} error={state.status === 'error' ? state.message : undefined} onRetry={reload}>
          {view === 'calendar'
            ? <AppointmentCalendar items={scopedItems} mode={mode} date={date} today={today} onMode={setMode} onDate={setDate} onOpen={setSelected} />
            : <AppointmentList items={listItems} total={scopedItems.length} filters={filters} from={range.from} to={range.to} today={today}
              onFilters={setFilters} onRange={changeRange} onPreset={preset} onOpen={setSelected} rangeError={rangeError} />}
        </LoadState>
        <AppointmentDetailDialog
          item={selected}
          staffName={user.ho_ten}
          fallbackFocus={fallback}
          onClose={() => setSelected(null)}
          onUpdated={refresh}
        />
      </div>
    </StaffLayout>
  );
}
