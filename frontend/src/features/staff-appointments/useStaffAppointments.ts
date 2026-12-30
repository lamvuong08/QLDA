import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { staffShiftsApi } from '../staff-shifts/staffShifts.api';
import { attachShiftHours } from './model';
import type { StaffAppointment } from './model';
import { staffAppointmentErrorMessage, staffAppointmentsApi } from './staffAppointments.api';

export type AppointmentsState =
  | { status: 'loading' }
  | { status: 'ready'; items: StaffAppointment[] }
  | { status: 'error'; message: string };

/** Loads the signed-in staff member's appointments from GET /staff/appointments (max 31 days inclusive) and enriches shift hours from GET /staff/shifts. */
export function useStaffAppointments(from: string, to: string) {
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
      staffShiftsApi.list(from, to).catch(() => []),
    ]).then(([appointments, shifts]) => {
      if (!controller.signal.aborted) {
        setState({ status: 'ready', items: attachShiftHours(appointments, shifts) });
      }
    }).catch(cause => {
      if (controller.signal.aborted) return;
      handleAuthError(cause);
      setState({ status: 'error', message: staffAppointmentErrorMessage(cause) });
    });
    return () => controller.abort();
  }, [from, to, attempt, handleAuthError]);

  const reload = useCallback(() => setAttempt(value => value + 1), []);

  /** Refreshes the list in place without unmounting the open detail drawer. */
  const refresh = useCallback(async () => {
    const currentRange = latestRange.current;
    try {
      const [appointments, shifts] = await Promise.all([
        staffAppointmentsApi.list(currentRange.from, currentRange.to),
        staffShiftsApi.list(currentRange.from, currentRange.to).catch(() => []),
      ]);
      if (latestRange.current.from === currentRange.from && latestRange.current.to === currentRange.to) {
        setState({ status: 'ready', items: attachShiftHours(appointments, shifts) });
      }
    } catch (cause) {
      handleAuthError(cause);
    }
  }, [handleAuthError]);

  return { state, reload, refresh };
}
