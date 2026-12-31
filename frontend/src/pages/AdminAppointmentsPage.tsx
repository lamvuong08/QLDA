import { useCallback, useRef } from 'react';
import { Text } from '@astryxdesign/core/Text';
import { CalendarDays, List } from 'lucide-react';
import { FeatureNotice } from '../components/FeatureNotice';
import { adminOrderPath } from '../features/admin-orders/routes';
import { shiftsApi } from '../features/admin-shifts/shifts.api';
import { AppointmentCalendar } from '../features/staff-appointments/AppointmentCalendar';
import { AppointmentList } from '../features/staff-appointments/AppointmentList';
import { AppointmentDetailDialog, LoadState } from '../features/staff-appointments/StaffAppointmentParts';
import { useAppointmentWorkspace } from '../features/staff-appointments/useStaffAppointments';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { AdminLayout } from '../layouts/AdminLayout';
import '../styles/staff-orders.css';
import '../styles/staff-appointments.css';

export default function AdminAppointmentsPage() {
  const notice = useFeatureNotice();
  const filterRef = useRef<HTMLSelectElement | null>(null);
  const loadShifts = useCallback((from: string, to: string) => shiftsApi.list(from, to), []);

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
    staffId,
    setStaffId,
    staffOptions,
    resetAllFilters,
    selected,
    setSelected,
    state,
    reload,
    refresh,
    allItems,
    scopedItems,
    listItems,
  } = useAppointmentWorkspace({ loadShifts, isAdmin: true });

  return (
    <>
      <AdminLayout activeItem="appointments" title="Lịch hẹn" onUnavailable={notice.showUpcoming}>
        <div className="staff-workspace">
          <div className="sa-page">
            <Text as="p" className="sa-subtitle">
              Theo dõi và điều phối lịch hẹn khách hàng của toàn bộ nhân viên theo khung giờ hoặc danh sách.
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

              <label className="sa-staff-filter">
                <span className="sa-staff-filter-label">Nhân viên</span>
                <select
                  ref={filterRef}
                  className="sa-select sa-staff-select"
                  aria-label="Lọc theo nhân viên"
                  value={staffId}
                  onChange={event => setStaffId(Number(event.target.value))}
                >
                  <option value={0}>Tất cả nhân viên</option>
                  {staffOptions.map(member => (
                    <option key={member.id} value={member.id}>{member.name}</option>
                  ))}
                </select>
              </label>
            </div>

            <LoadState loading={state.status === 'loading'} error={state.status === 'error' ? state.message : undefined} onRetry={reload}>
              {view === 'calendar' ? (
                <AppointmentCalendar
                  items={scopedItems}
                  mode={mode}
                  date={date}
                  today={today}
                  showStaffName
                  onMode={setMode}
                  onDate={setDate}
                  onOpen={setSelected}
                />
              ) : (
                <AppointmentList
                  items={listItems}
                  total={allItems.length}
                  filters={filters}
                  from={range.from}
                  to={range.to}
                  today={today}
                  showStaff
                  extraFiltered={staffId !== 0}
                  onFilters={setFilters}
                  onClearAllFilters={resetAllFilters}
                  onRange={changeRange}
                  onPreset={preset}
                  onOpen={setSelected}
                  rangeError={rangeError}
                />
              )}
            </LoadState>

            <AppointmentDetailDialog
              item={selected}
              isAdmin
              orderHref={adminOrderPath}
              paymentHref={null}
              fallbackFocus={filterRef}
              onClose={() => setSelected(null)}
              onUpdated={refresh}
            />
          </div>
        </div>
      </AdminLayout>
      <FeatureNotice dialogRef={notice.dialogRef} message={notice.message} />
    </>
  );
}
