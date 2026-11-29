import axiosInstance from "@/axiosInstance";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import React from "react";
import { ShiftsPanel } from "../ShiftsPanel";

jest.mock("expo-router", () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  useFocusEffect: (effect: () => void) => require("react").useEffect(effect, [effect]),
}));

const api = axiosInstance as jest.Mocked<typeof axiosInstance>;

const SHIFTS = [
  {
    code: "school",
    label: "School hours",
    start_time: "09:00:00",
    end_time: "15:00:00",
    hours: 6,
    overnight: false,
    description: "Fits around the school run",
  },
  {
    code: "night",
    label: "Night (12 h)",
    start_time: "20:00:00",
    end_time: "08:00:00",
    hours: 12,
    overnight: true,
    description: "Night monitoring",
  },
];

const mockLoad = (choices = [{ day_of_week: 6, shift_code: "night" }], liveIn = false) =>
  api.get.mockImplementation(async (url: string) => {
    if (url === "shifts/") return { data: SHIFTS };
    if (url === "shifts/me") return { data: { choices } };
    return { data: { nurse: { continuous_care_available: liveIn } } };
  });

beforeEach(() => jest.clearAllMocks());

it("shows the shifts with their hours and the saved picks", async () => {
  mockLoad();
  render(<ShiftsPanel />);
  expect(await screen.findByText("School hours")).toBeTruthy();
  expect(screen.getByText("8 PM – 8 AM (next day)")).toBeTruthy();
  expect(screen.getByText("Patients can book you in 1 shift a week.")).toBeTruthy();
  const night = within(screen.getByTestId("shift-night"));
  expect(night.getByRole("button", { name: "Sun", selected: true })).toBeTruthy();
  expect(night.getByRole("button", { name: "Mon", selected: false })).toBeTruthy();
  expect(screen.getByText("Shifts saved")).toBeTruthy();
});

it("saves school hours on weekdays alongside the existing night", async () => {
  mockLoad();
  api.put.mockImplementation(async (_url: string, body: any) => ({ data: body }));
  render(<ShiftsPanel />);
  const school = within(await screen.findByTestId("shift-school"));
  fireEvent.press(school.getByText("Weekdays"));
  fireEvent.press(screen.getByText("Save shifts"));

  await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
  const [url, body] = api.put.mock.calls[0] as [string, { choices: unknown[] }];
  expect(url).toBe("shifts/me");
  expect(body.choices).toHaveLength(6);
  expect(body.choices).toContainEqual({ day_of_week: 6, shift_code: "night" });
  expect(body.choices).toContainEqual({ day_of_week: 4, shift_code: "school" });
  expect(await screen.findByText("Shifts saved")).toBeTruthy();
});

it("turns live-in care on through the profile", async () => {
  mockLoad([], false);
  api.put.mockResolvedValueOnce({ data: { nurse: { continuous_care_available: true } } });
  render(<ShiftsPanel />);
  fireEvent(await screen.findByLabelText("Live-in care"), "valueChange", true);
  await waitFor(() =>
    expect(api.put).toHaveBeenCalledWith("nurses/me", { continuous_care_available: true }),
  );
});
