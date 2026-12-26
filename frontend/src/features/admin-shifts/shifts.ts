import { isDate, spaNow } from '../booking/model.ts';

export type Shift = { id: number; staffId: number; staffName: string; date: string; starts: string; ends: string; active: boolean };
export type StaffOption = { id: number; name: string };
export type NewShiftValues = { staffIds: number[]; from: string; to: string; weekdays: number[]; starts: string; ends: string };

export const maxRangeDays = 31;
export const weekdayLabels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;
export const weekdayNames = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'] as const;

const dayMs = 86_400_000;
const utc = (date: string) => Date.parse(`${date}T00:00:00Z`);

export function addDays(date: string, days: number) {
  return new Date(utc(date) + days * dayMs).toISOString().slice(0, 10);
}

/** ISO weekday: 1 = Monday ... 7 = Sunday. */
export function isoWeekday(date: string) {
  return new Date(utc(date)).getUTCDay() || 7;
}

export function weekStart(date: string) {
  return addDays(date, 1 - isoWeekday(date));
}

/** Half-hour choices, plus the current value when a stored shift uses another minute. */
export function timeOptions(current?: string) {
  const times = Array.from({ length: 35 }, (_, index) => {
    const minutes = 6 * 60 + index * 30;
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  });
  return current && !times.includes(current) ? [...times, current].sort() : times;
}

export function validateNewShifts(values: NewShiftValues, today = spaNow().date) {
  if (!values.staffIds.length) return 'Vui lòng chọn ít nhất một nhân viên.';
  if (!isDate(values.from) || !isDate(values.to)) return 'Vui lòng chọn ngày bắt đầu và ngày kết thúc.';
  if (values.from < today) return 'Ngày bắt đầu không được ở quá khứ.';
  if (values.to < values.from) return 'Ngày kết thúc phải từ ngày bắt đầu trở đi.';
  const length = (utc(values.to) - utc(values.from)) / dayMs + 1;
  if (length > maxRangeDays) return `Mỗi lần chỉ tạo tối đa ${maxRangeDays} ngày.`;
  if (!Array.from({ length }, (_, index) => isoWeekday(addDays(values.from, index))).some(day => values.weekdays.includes(day))) {
    return 'Khoảng ngày không chứa thứ nào đã chọn.';
  }
  return validateHours(values.starts, values.ends);
}

export function validateHours(starts: string, ends: string) {
  return starts < ends ? '' : 'Giờ kết thúc phải sau giờ bắt đầu.';
}
