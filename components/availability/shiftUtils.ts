// Standard shifts (GET shifts/) and the nurse's per-day picks (GET/PUT shifts/me).

export interface Shift {
  code: string;
  label: string;
  start_time: string; // "20:00:00", IST wall clock
  end_time: string;
  hours: number;
  overnight: boolean;
  description: string;
}

export interface ShiftChoice {
  day_of_week: number; // 0 = Monday; a night shift belongs to the day it starts
  shift_code: string;
}

export const WEEKDAYS = [0, 1, 2, 3, 4];
export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

/** "20:00:00" -> "8 PM", "09:30:00" -> "9:30 AM" */
export const formatShiftTime = (value: string) => {
  const [hours, minutes] = value.split(":").map(Number);
  const period = hours >= 12 ? "PM" : "AM";
  const hour = hours % 12 === 0 ? 12 : hours % 12;
  return minutes
    ? `${hour}:${String(minutes).padStart(2, "0")} ${period}`
    : `${hour} ${period}`;
};

export const shiftHours = (shift: Shift) =>
  `${formatShiftTime(shift.start_time)} – ${formatShiftTime(shift.end_time)}${
    shift.overnight ? " (next day)" : ""
  }`;

export const daysFor = (choices: ShiftChoice[], code: string) =>
  choices
    .filter((c) => c.shift_code === code)
    .map((c) => c.day_of_week)
    .sort((a, b) => a - b);

export const toggleDay = (
  choices: ShiftChoice[],
  code: string,
  day: number,
): ShiftChoice[] =>
  choices.some((c) => c.shift_code === code && c.day_of_week === day)
    ? choices.filter((c) => !(c.shift_code === code && c.day_of_week === day))
    : [...choices, { day_of_week: day, shift_code: code }];

/** Sets a shift to exactly these days; the same days again clears it. */
export const setDays = (
  choices: ShiftChoice[],
  code: string,
  days: number[],
): ShiftChoice[] => {
  const others = choices.filter((c) => c.shift_code !== code);
  const current = daysFor(choices, code);
  const same =
    current.length === days.length && current.every((d, i) => d === days[i]);
  return same
    ? others
    : [
        ...others,
        ...days.map((day) => ({ day_of_week: day, shift_code: code })),
      ];
};

const key = (c: ShiftChoice) => `${c.day_of_week}:${c.shift_code}`;

export const sameChoices = (a: ShiftChoice[], b: ShiftChoice[]) => {
  const keys = new Set(a.map(key));
  return a.length === b.length && b.every((c) => keys.has(key(c)));
};
