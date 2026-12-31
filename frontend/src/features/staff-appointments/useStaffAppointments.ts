import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import type { ListedShift } from '../admin-shifts/appointments';
import { addDays, weekStart } from '../admin-shifts/shifts';
import type { StaffOption } from '../admin-shifts/shifts';
import { spaNow } from '../booking/model';
import { staffShiftsApi } from '../staff-shifts/staffShifts.api';
import { attachShiftHours, collectStaffOptions, filterAppointments, filterByStaff, noFilters } from './model';
import type { AppointmentFilters, StaffAppointment } from './model';
import { staffAppointmentErrorMessage, staffAppointmentsApi } from './staffAppointments.api';

export type ShiftSourceResult = {
  shifts: ListedShift[];
  staff?: StaffOption[];
};

export type LoadAppointmentShifts = (from: string, to: string) => Promise<ShiftSourceResult>;

export type UseStaffAppointmentsOptions = {
  loadShifts?: LoadAppointmentShifts;
  isAdmin?: boolean;
};

export type AppointmentsState =
  | { status: 'loading' }
  | { status: 'ready'; items: StaffAppointment[]; staff: StaffOption[] }
  | { status: 'error'; message: string };

const defaultLoadShifts: LoadAppointmentShifts = async (from, to) => ({
  shifts: await staffShiftsApi.list(from, to),
});

const maxSpanDays = 30; // the API accepts at most 31 days inclusive
const spanDays = (from: string, to: string) => (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000;

/** Loads appointments from GET /staff/appointments (max 31 days inclusive) and enriches shift hours from the supplied shift source. */
export function useStaffAppointments(from: string, to: string, options: UseStaffAppointmentsOptions = {}) {
  const { loadShifts = defaultLoadShifts, isAdmin = false } = options;
  const { unauthorized, restore } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<AppointmentsState>({ status: 'loading' });
  const latestRange = useRef({ from, to });
  latestRange.current = { from, to };

  const handleAuthError = useCallback((cause: unknown) => {
    if (cause instanceof ApiError && cause.status === 401) unauthorized();
    if (cause instanceof ApiError && cause.status === 403 && !cause.code.startsWith('CSRF_')) {
      void restore({ background: true });
    }
  }, [restore, unauthorized]);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading' });
    Promise.all([
      staffAppointmentsApi.list(from, to, { signal: controller.signal }),
      loadShifts(from, to).catch((): ShiftSourceResult => ({ shifts: [], staff: [] })),
    ]).then(([appointments, shiftResult]) => {
      if (!controller.signal.aborted) {
        setState({
          status: 'ready',
          items: attachShiftHours(appointments, shiftResult.shifts),
          staff: collectStaffOptions(appointments, shiftResult.staff ?? []),
        });
      }
    }).catch(cause => {
      if (controller.signal.aborted) return;
      handleAuthError(cause);
      setState({ status: 'error', message: staffAppointmentErrorMessage(cause, { isAdmin }) });
    });
    return () => controller.abort();
  }, [from, to, attempt, loadShifts, isAdmin, handleAuthError]);

  const reload = useCallback(() => setAttempt(value => value + 1), []);

  /** Refreshes the list in place without unmounting the open detail drawer. */
  const refresh = useCallback(async () => {
    const currentRange = latestRange.current;
    try {
      const [appointments, shiftResult] = await Promise.all([
        staffAppointmentsApi.list(currentRange.from, currentRange.to),
        loadShifts(currentRange.from, currentRange.to).catch((): ShiftSourceResult => ({ shifts: [], staff: [] })),
      ]);
      if (latestRange.current.from === currentRange.from && latestRange.current.to === currentRange.to) {
        setState({
          status: 'ready',
          items: attachShiftHours(appointments, shiftResult.shifts),
          staff: collectStaffOptions(appointments, shiftResult.staff ?? []),
        });
      }
    } catch (cause) {
      handleAuthError(cause);
    }
  }, [loadShifts, handleAuthError]);

  return { state, reload, refresh };
}

/** Shared view, date-range, filter, and selection controller reused by StaffAppointmentsPage and AdminAppointmentsPage. */
export function useAppointmentWorkspace(options: UseStaffAppointmentsOptions = {}) {
  const today = spaNow().date;
  const [view, setView] = useState<'calendar' | 'list'>('calendar');
  const [mode, setMode] = useState<'day' | 'week'>('day');
  const [date, setDate] = useState(today);
  const [range, setRange] = useState(() => ({ from: weekStart(today), to: addDays(weekStart(today), 13) }));
  const [rangeError, setRangeError] = useState('');
  const [filters, setFilters] = useState<AppointmentFilters>(noFilters);
  const [staffId, setStaffId] = useState(0);
  const [knownStaff, setKnownStaff] = useState<StaffOption[]>([]);
  const [selected, setSelected] = useState<StaffAppointment | null>(null);

  const from = view === 'calendar' ? weekStart(date) : range.from;
  const to = view === 'calendar' ? addDays(weekStart(date), 6) : range.to;
  const { state, reload, refresh } = useStaffAppointments(from, to, options);

  // Merge newly discovered staff options across date navigations so an active filter never loses its label.
  useEffect(() => {
    if (state.status !== 'ready') return;
    setKnownStaff(previous => {
      if (!previous.length && !state.staff.length) return previous;
      return collectStaffOptions([], [...previous, ...state.staff]);
    });
  }, [state]);

  // Keep selected summary synchronized when the list refreshes in place.
  useEffect(() => {
    if (state.status !== 'ready' || !selected) return;
    const latest = state.items.find(entry => entry.id === selected.id);
    if (latest && latest !== selected) setSelected(latest);
  }, [state, selected]);

  const changeRange = useCallback((nextFrom: string, nextTo: string) => {
    if (nextTo < nextFrom) {
      setRangeError('Ngày kết thúc phải từ ngày bắt đầu trở đi.');
      return;
    }
    if (spanDays(nextFrom, nextTo) > maxSpanDays) {
      setRangeError('Chỉ xem được tối đa 31 ngày mỗi lần.');
      return;
    }
    setRangeError('');
    setRange({ from: nextFrom, to: nextTo });
  }, []);

  const preset = useCallback((kind: 'today' | 'week') => {
    if (kind === 'today') changeRange(today, today);
    else changeRange(weekStart(today), addDays(weekStart(today), 6));
  }, [changeRange, today]);

  const resetAllFilters = useCallback(() => {
    setFilters(noFilters);
    setStaffId(0);
  }, []);

  const allItems = state.status === 'ready' ? state.items : [];
  const staffOptions = useMemo(
    () => (state.status === 'ready' ? collectStaffOptions([], [...knownStaff, ...state.staff]) : knownStaff),
    [knownStaff, state],
  );
  const scopedItems = useMemo(() => filterByStaff(allItems, staffId), [allItems, staffId]);
  const listItems = useMemo(() => filterAppointments(scopedItems, filters), [scopedItems, filters]);

  return {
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
  };
}
