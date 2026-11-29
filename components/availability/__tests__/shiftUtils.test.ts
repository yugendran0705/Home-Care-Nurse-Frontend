import {
  ALL_DAYS,
  daysFor,
  formatShiftTime,
  sameChoices,
  setDays,
  Shift,
  shiftHours,
  toggleDay,
  WEEKDAYS,
} from "../shiftUtils";

const night: Shift = {
  code: "night",
  label: "Night (12 h)",
  start_time: "20:00:00",
  end_time: "08:00:00",
  hours: 12,
  overnight: true,
  description: "",
};

it("formats shift times", () => {
  expect(formatShiftTime("09:00:00")).toBe("9 AM");
  expect(formatShiftTime("12:00:00")).toBe("12 PM");
  expect(formatShiftTime("00:30:00")).toBe("12:30 AM");
  expect(shiftHours(night)).toBe("8 PM – 8 AM (next day)");
});

it("toggles one day of one shift", () => {
  const once = toggleDay([], "school", 2);
  expect(once).toEqual([{ day_of_week: 2, shift_code: "school" }]);
  expect(toggleDay(once, "school", 2)).toEqual([]);
  expect(daysFor(toggleDay(once, "night", 2), "school")).toEqual([2]);
});

it("sets weekdays or every day, and the same set again clears it", () => {
  const weekdays = setDays([{ day_of_week: 6, shift_code: "day" }], "day", WEEKDAYS);
  expect(daysFor(weekdays, "day")).toEqual(WEEKDAYS);
  expect(daysFor(setDays(weekdays, "day", ALL_DAYS), "day")).toEqual(ALL_DAYS);
  expect(setDays(weekdays, "day", WEEKDAYS)).toEqual([]);
});

it("compares picks regardless of order", () => {
  const a = [
    { day_of_week: 0, shift_code: "day" },
    { day_of_week: 1, shift_code: "night" },
  ];
  expect(sameChoices(a, [...a].reverse())).toBe(true);
  expect(sameChoices(a, a.slice(1))).toBe(false);
});
