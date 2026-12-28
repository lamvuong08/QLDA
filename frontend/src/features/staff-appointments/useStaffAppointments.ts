import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { shiftErrorMessage } from '../admin-shifts/shifts.api';
import { staffShiftsApi } from '../staff-shifts/staffShifts.api';
import { appointmentsFromShifts } from './model';
import type { StaffAppointment } from './model';

export type AppointmentsState =
  | { status: 'loading' }
  | { status: 'ready'; items: StaffAppointment[]; incomplete: boolean }
  | { status: 'error'; message: string };

/** Loads the signed-in staff member's appointments for an inclusive date range (the API allows at most 31 days). */
export function useStaffAppointments(from: string, to: string) {
  const { unauthorized, restore } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<AppointmentsState>({ status: 'loading' });
  useEffect(() => {
    let active = true;
    setState({ status: 'loading' });
    staffShiftsApi.list(from, to).then(shifts => {
      if (active) setState({ status: 'ready', ...appointmentsFromShifts(shifts) });
    }).catch(cause => {
      if (!active) return;
      if (cause instanceof ApiError && cause.status === 401) unauthorized();
      if (cause instanceof ApiError && cause.status === 403) void restore({ background: true });
      const offline = !(cause instanceof ApiError);
      setState({ status: 'error', message: offline ? 'Không kết nối được máy chủ. Vui lòng kiểm tra mạng và thử lại.' : shiftErrorMessage(cause).replace('lịch làm việc', 'lịch hẹn') });
    });
    return () => { active = false; };
  }, [from, to, attempt, restore, unauthorized]);
  const reload = useCallback(() => setAttempt(value => value + 1), []);
  return { state, reload };
}
