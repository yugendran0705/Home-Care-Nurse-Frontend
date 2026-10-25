import axiosInstance from "@/axiosInstance";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import React from "react";
import { CompleteVisitSheet } from "../CompleteVisitSheet";
import type { Booking } from "../bookingUtils";

const api = axiosInstance as jest.Mocked<typeof axiosInstance>;

const visit = { id: "visit-1" } as Booking;

const renderSheet = () => {
  const onCompleted = jest.fn();
  render(<CompleteVisitSheet booking={visit} onClose={jest.fn()} onCompleted={onCompleted} />);
  return { onCompleted, input: screen.getByPlaceholderText("000000") };
};

// The sheet's title and its button both read "Complete visit"; the button is second.
const pressSubmit = () => fireEvent.press(screen.getAllByText("Complete visit")[1]);

beforeEach(() => jest.clearAllMocks());

it("asks for six digits before calling the API", () => {
  const { input } = renderSheet();
  fireEvent.changeText(input, "123");
  pressSubmit();
  expect(api.post).not.toHaveBeenCalled();
  expect(screen.getByText("Enter the 6-digit code from the patient's app.")).toBeTruthy();
});

it("strips non-digits as the nurse types", () => {
  const { input } = renderSheet();
  fireEvent.changeText(input, "12-34ab56");
  expect(input.props.value).toBe("123456");
});

it("submits the code and reports success", async () => {
  api.post.mockResolvedValueOnce({ data: {} });
  const { input, onCompleted } = renderSheet();
  fireEvent.changeText(input, "123456");
  pressSubmit();
  await waitFor(() => expect(onCompleted).toHaveBeenCalled());
  expect(api.post).toHaveBeenCalledWith("bookings/visit-1/complete", { otp: "123456" });
});

it.each([
  [400, "Incorrect completion code."],
  [409, "No completion code has been issued for this booking."],
  [429, "Too many incorrect codes. Ask the patient to re-open the booking in their app for a fresh code."],
])("shows the API's message for a %i", async (status, detail) => {
  api.post.mockRejectedValueOnce({ response: { status, data: { detail } } });
  const { input, onCompleted } = renderSheet();
  fireEvent.changeText(input, "123456");
  pressSubmit();
  expect(await screen.findByText(detail)).toBeTruthy();
  expect(onCompleted).not.toHaveBeenCalled();
});
