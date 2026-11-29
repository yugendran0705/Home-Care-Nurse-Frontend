import axiosInstance from "@/axiosInstance";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import React from "react";
import { CancelBookingSheet } from "../CancelBookingSheet";
import type { Booking } from "../bookingUtils";

const api = axiosInstance as jest.Mocked<typeof axiosInstance>;

const booking = { id: "booking-1" } as Booking;
const shift = {
  id: "shift-3",
  scheduled_start_time: "2030-01-10T04:30:00Z",
} as Booking;

const preview = (overrides = {}) => ({
  data: {
    cancellable: true,
    reason: null,
    visits_to_cancel: 5,
    refund_amount: "357.16",
    short_notice: false,
    patient_name: "Yugen S",
    ...overrides,
  },
});

const renderSheet = (s: Booking | null = null) => {
  const onCancelled = jest.fn();
  const onClose = jest.fn();
  render(
    <CancelBookingSheet
      booking={booking}
      shift={s}
      onClose={onClose}
      onCancelled={onCancelled}
    />,
  );
  return { onCancelled, onClose };
};

// Title and button can share wording; the button is always the last match.
const pressConfirm = (label: string) => {
  const matches = screen.getAllByText(label);
  fireEvent.press(matches[matches.length - 1], { stopPropagation: jest.fn() });
};

beforeEach(() => jest.clearAllMocks());

it("previews the whole booking with the patient's full refund", async () => {
  api.get.mockResolvedValueOnce(preview());
  renderSheet();
  expect(
    await screen.findByText(
      "This cancels 5 upcoming visits with Yugen S. They'll get a full refund of ₹357.16 and be told you can't make it.",
    ),
  ).toBeTruthy();
  expect(api.get).toHaveBeenCalledWith(
    "bookings/booking-1/nurse-cancellation",
    { params: {} },
  );
});

it("previews a single shift by id", async () => {
  api.get.mockResolvedValueOnce(
    preview({ visits_to_cancel: 1, refund_amount: "71.42" }),
  );
  renderSheet(shift);
  expect(
    await screen.findByText(/This cancels 1 visit with Yugen S/),
  ).toBeTruthy();
  expect(api.get).toHaveBeenCalledWith(
    "bookings/booking-1/nurse-cancellation",
    {
      params: { shift_id: "shift-3" },
    },
  );
});

it("warns about short notice", async () => {
  api.get.mockResolvedValueOnce(preview({ short_notice: true }));
  renderSheet();
  expect(await screen.findByText(/starts within 24 hours/)).toBeTruthy();
});

it("requires a reason before cancelling", async () => {
  api.get.mockResolvedValueOnce(preview());
  renderSheet();
  await screen.findByText(/This cancels/);
  expect(screen.getByText("Choose a reason to continue.")).toBeTruthy();
  pressConfirm("Cancel booking");
  expect(api.post).not.toHaveBeenCalled();
});

it("sends the reason, note and shift", async () => {
  api.get.mockResolvedValueOnce(preview({ visits_to_cancel: 1 }));
  api.post.mockResolvedValueOnce({ data: {} });
  const { onCancelled } = renderSheet(shift);
  await screen.findByText(/This cancels/);

  fireEvent.press(screen.getByText("I'm unwell"));
  fireEvent.changeText(
    screen.getByPlaceholderText("Add a note for our team (optional)"),
    "  Fever  ",
  );
  pressConfirm("Cancel visit");

  await waitFor(() => expect(onCancelled).toHaveBeenCalled());
  expect(api.post).toHaveBeenCalledWith("bookings/booking-1/nurse-cancel", {
    reason: "Unwell",
    note: "Fever",
    shift_id: "shift-3",
  });
});

it("shows why it can't be cancelled and won't submit", async () => {
  api.get.mockResolvedValueOnce(
    preview({
      cancellable: false,
      reason: "There are no upcoming visits left to cancel.",
    }),
  );
  renderSheet();
  expect(
    await screen.findByText("There are no upcoming visits left to cancel."),
  ).toBeTruthy();
  fireEvent.press(screen.getByText("Emergency"));
  pressConfirm("Cancel booking");
  expect(api.post).not.toHaveBeenCalled();
});

it("shows the API's error and stays open", async () => {
  api.get.mockResolvedValueOnce(preview());
  api.post.mockRejectedValueOnce({
    response: {
      status: 409,
      data: {
        detail: "This visit has already started, so it can't be cancelled.",
      },
    },
  });
  const { onCancelled } = renderSheet();
  await screen.findByText(/This cancels/);
  fireEvent.press(screen.getByText("Schedule conflict"));
  pressConfirm("Cancel booking");
  expect(
    await screen.findByText(
      "This visit has already started, so it can't be cancelled.",
    ),
  ).toBeTruthy();
  expect(onCancelled).not.toHaveBeenCalled();
});

it("'Keep booking' closes without calling the API", async () => {
  api.get.mockResolvedValueOnce(preview());
  const { onClose } = renderSheet();
  await screen.findByText(/This cancels/);
  fireEvent.press(screen.getByText("Keep booking"));
  expect(onClose).toHaveBeenCalled();
  expect(api.post).not.toHaveBeenCalled();
});
