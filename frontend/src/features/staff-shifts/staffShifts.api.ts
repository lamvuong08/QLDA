import { ApiError, apiRequest } from '../../services/apiClient.ts';
import type { ApiRequest } from '../../services/apiClient.ts';
import { parseListedShift } from '../admin-shifts/shifts.api.ts';
import { addDays } from '../admin-shifts/shifts.ts';
import type { ListedShift } from '../admin-shifts/appointments.ts';

export type ShiftDay = { date: string; shifts: ListedShift[] };

export function createStaffShiftsApi(request: ApiRequest = apiRequest) {
  return {
    /** The signed-in staff member's shifts; the server takes the account from the session. */
    async list(from: string, to: string): Promise<ListedShift[]> {
      const { data } = (await request<{ shifts?: unknown } | null>(`/staff/shifts?${new URLSearchParams({ from, to })}`)).body;
      if (!data || !Array.isArray(data.shifts)) throw new ApiError(200, 'INVALID_RESPONSE');
      return data.shifts.map(parseListedShift);
    },
  };
}

export const staffShiftsApi = createStaffShiftsApi();

/** All seven days from Monday, including the days without a shift. */
export function weekDays(monday: string, shifts: ListedShift[]): ShiftDay[] {
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(monday, index);
    return { date, shifts: shifts.filter(shift => shift.date === date).sort((a, b) => a.starts.localeCompare(b.starts)) };
  });
}
