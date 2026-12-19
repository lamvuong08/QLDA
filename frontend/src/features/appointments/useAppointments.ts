import { useCallback, useEffect, useState } from 'react';
import { loadAppointments } from './data';
import type { Appointment, AppointmentLoader, AppointmentsState } from './model';

export function useAppointments(loader: AppointmentLoader = loadAppointments) {
  const [state, setState] = useState<AppointmentsState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading' });
    void Promise.resolve().then(() => loader(controller.signal)).then(items => {
      if (!controller.signal.aborted) setState({ status: 'ready', items });
    }).catch(() => {
      if (!controller.signal.aborted) setState({ status: 'error' });
    });
    return () => controller.abort();
  }, [loader, attempt]);
  const reload = useCallback(() => setAttempt(previous => previous + 1), []);
  const replaceAppointment = useCallback((updated: Appointment) => {
    setState(previous => previous.status === 'ready'
      ? { status: 'ready', items: previous.items.map(item => item.id === updated.id ? updated : item) }
      : previous);
  }, []);
  return { state, reload, replaceAppointment };
}
