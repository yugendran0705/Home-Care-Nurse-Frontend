import axiosInstance from "@/axiosInstance";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import React from "react";
import { DeactivateAccountSheet, formatRupees } from "../DeactivateAccountSheet";

const api = axiosInstance as jest.Mocked<typeof axiosInstance>;

const preview = (overrides = {}) => ({
  data: {
    upcoming_bookings: 2,
    upcoming_visits: 8,
    patients: 2,
    refund_amount: "571.43",
    ...overrides,
  },
});

const renderSheet = () => {
  const onDeactivated = jest.fn();
  const onClose = jest.fn();
  render(<DeactivateAccountSheet visible onClose={onClose} onDeactivated={onDeactivated} />);
  return { onDeactivated, onClose };
};

beforeEach(() => jest.clearAllMocks());

it("shows exactly what deactivating will cancel and refund", async () => {
  api.get.mockResolvedValueOnce(preview());
  renderSheet();
  expect(
    await screen.findByText(
      "This will cancel 8 upcoming visits for 2 patients. They'll get a full refund of ₹571.43.",
    ),
  ).toBeTruthy();
  expect(api.get).toHaveBeenCalledWith("nurses/me/deactivation");
});

it("uses singular wording for one visit and one patient", async () => {
  api.get.mockResolvedValueOnce(preview({ upcoming_visits: 1, patients: 1, refund_amount: "500" }));
  renderSheet();
  expect(
    await screen.findByText(
      "This will cancel 1 upcoming visit for 1 patient. They'll get a full refund of ₹500.00.",
    ),
  ).toBeTruthy();
});

it("says nothing will be cancelled when there are no upcoming visits", async () => {
  api.get.mockResolvedValueOnce(preview({ upcoming_visits: 0, patients: 0, refund_amount: "0" }));
  renderSheet();
  expect(await screen.findByText("You have no upcoming visits, so nothing will be cancelled.")).toBeTruthy();
});

it("sends the chosen reason and trimmed note", async () => {
  api.get.mockResolvedValueOnce(preview());
  const result = { cancelled_visits: 8, patients: 2, refund_amount: "571.43", refund_pending_amount: "0" };
  api.post.mockResolvedValueOnce({ data: result });
  const { onDeactivated } = renderSheet();
  await screen.findByText(/This will cancel/);

  fireEvent.press(screen.getByText("Moved city"));
  fireEvent.changeText(screen.getByPlaceholderText("Anything you'd like to tell us"), "  Relocating  ");
  fireEvent.press(screen.getByText("Deactivate"));

  await waitFor(() => expect(onDeactivated).toHaveBeenCalledWith(result));
  expect(api.post).toHaveBeenCalledWith("nurses/me/deactivate", {
    reason: "Moved_City",
    note: "Relocating",
  });
});

it("tapping a selected reason clears it, and an empty note is sent as null", async () => {
  api.get.mockResolvedValueOnce(preview());
  api.post.mockResolvedValueOnce({ data: {} });
  renderSheet();
  await screen.findByText(/This will cancel/);

  fireEvent.press(screen.getByText("Taking a break"));
  fireEvent.press(screen.getByText("Taking a break"));
  fireEvent.press(screen.getByText("Deactivate"));

  await waitFor(() =>
    expect(api.post).toHaveBeenCalledWith("nurses/me/deactivate", { reason: null, note: null }),
  );
});

it("shows the API's error and stays open", async () => {
  api.get.mockResolvedValueOnce(preview());
  api.post.mockRejectedValueOnce({
    response: { status: 409, data: { detail: "Your account is already deactivated." } },
  });
  const { onDeactivated } = renderSheet();
  await screen.findByText(/This will cancel/);
  fireEvent.press(screen.getByText("Deactivate"));
  expect(await screen.findByText("Your account is already deactivated.")).toBeTruthy();
  expect(onDeactivated).not.toHaveBeenCalled();
});

it("won't deactivate if the preview failed to load", async () => {
  api.get.mockRejectedValueOnce(new Error("Network Error"));
  renderSheet();
  expect(await screen.findByText("Couldn't check your upcoming visits.")).toBeTruthy();
  // The button is disabled, so the press bubbles to the sheet, which expects
  // the event object a real tap always carries.
  fireEvent.press(screen.getByText("Deactivate"), { stopPropagation: jest.fn() });
  expect(api.post).not.toHaveBeenCalled();
});

it("'Keep my account active' closes without calling the API", async () => {
  api.get.mockResolvedValueOnce(preview());
  const { onClose } = renderSheet();
  await screen.findByText(/This will cancel/);
  fireEvent.press(screen.getByText("Keep my account active"));
  expect(onClose).toHaveBeenCalled();
  expect(api.post).not.toHaveBeenCalled();
});

it("formats rupees the Indian way", () => {
  expect(formatRupees("150000")).toBe("₹1,50,000.00");
  expect(formatRupees(71.4)).toBe("₹71.40");
});
