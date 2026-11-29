import { Colors } from "@/constants/Colors";
import {
  apiErrorMessage,
  isCompletable,
  isNurseCancellable,
  patientName,
  rootBookings,
  shiftsOf,
  shortAddress,
  statusMeta,
  type Booking,
} from "../bookingUtils";

const HOUR = 60 * 60 * 1000;

const booking = (overrides: Partial<Booking> = {}): Booking => ({
  id: "b1",
  patient_id: "p1",
  nurse_id: "n1",
  service_id: "s1",
  scheduled_start_time: new Date(Date.now() - HOUR).toISOString(),
  scheduled_end_time: new Date(Date.now()).toISOString(),
  total_amount: "500.00",
  booking_status: "Confirmed",
  payment_status: "Paid",
  parent_booking_id: null,
  patient: { id: "p1", first_name: "Yugen", last_name: "S" },
  service: { id: "s1", service_name: "Wound Dressing" },
  booking_address: {
    address_line_1: "1 Main St",
    city: "Chennai",
    pincode: "600008",
  },
  ...overrides,
});

describe("parent / shift split", () => {
  const parent = booking({ id: "parent" });
  const later = booking({
    id: "shift-2",
    parent_booking_id: "parent",
    scheduled_start_time: "2030-01-02T10:00:00Z",
  });
  const earlier = booking({
    id: "shift-1",
    parent_booking_id: "parent",
    scheduled_start_time: "2030-01-01T10:00:00Z",
  });
  const standalone = booking({ id: "single" });
  const all = [later, parent, earlier, standalone];

  it("lists only parents and standalone bookings as roots", () => {
    expect(rootBookings(all).map((b) => b.id)).toEqual(["parent", "single"]);
  });

  it("returns a parent's shifts earliest first", () => {
    expect(shiftsOf(all, "parent").map((b) => b.id)).toEqual([
      "shift-1",
      "shift-2",
    ]);
  });

  it("returns no shifts for a standalone booking", () => {
    expect(shiftsOf(all, "single")).toEqual([]);
  });
});

describe("isCompletable", () => {
  it("allows a confirmed visit that has started", () => {
    expect(isCompletable(booking())).toBe(true);
  });

  it("refuses a visit that hasn't started yet", () => {
    const future = new Date(Date.now() + HOUR).toISOString();
    expect(isCompletable(booking({ scheduled_start_time: future }))).toBe(
      false,
    );
  });

  it.each(["Pending", "Completed", "Cancelled", "Rejected"])(
    "refuses a %s visit",
    (status) => {
      expect(isCompletable(booking({ booking_status: status }))).toBe(false);
    },
  );
});

describe("isNurseCancellable", () => {
  const future = new Date(Date.now() + HOUR).toISOString();

  it("allows a confirmed visit that hasn't started", () => {
    expect(isNurseCancellable(booking({ scheduled_start_time: future }))).toBe(
      true,
    );
  });

  it("refuses a visit that has started", () => {
    expect(isNurseCancellable(booking())).toBe(false);
  });

  it.each(["Pending", "Completed", "Cancelled", "Rejected"])(
    "refuses a %s visit",
    (status) => {
      expect(
        isNurseCancellable(
          booking({ booking_status: status, scheduled_start_time: future }),
        ),
      ).toBe(false);
    },
  );
});

describe("display helpers", () => {
  it("builds the patient's name, falling back to 'Patient'", () => {
    expect(patientName(booking())).toBe("Yugen S");
    expect(patientName(booking({ patient: { id: "p1" } }))).toBe("Patient");
  });

  it("joins the short address and skips missing parts", () => {
    expect(shortAddress(booking().booking_address)).toBe(
      "1 Main St, Chennai, 600008",
    );
    expect(shortAddress({ city: "Chennai" })).toBe("Chennai");
    expect(shortAddress(undefined)).toBe("");
  });

  it("colours statuses: cancelled and rejected share the error style", () => {
    const colors = Colors.light;
    expect(statusMeta("Cancelled", colors).fg).toBe(colors.error);
    expect(statusMeta("Rejected", colors).fg).toBe(colors.error);
    expect(statusMeta("Rejected", colors).label).toBe("Cancelled by you");
    expect(statusMeta("Missed", colors).label).toBe("Missed");
    expect(statusMeta("Missed", colors).fg).toBe(colors.textSecondary);
    expect(statusMeta("Completed", colors).fg).toBe(colors.success);
    expect(statusMeta("Pending", colors).fg).toBe(colors.warning);
  });
});

describe("apiErrorMessage", () => {
  it("shows the API's own message when there is one", () => {
    const error = {
      response: { data: { detail: "Incorrect completion code." } },
    };
    expect(apiErrorMessage(error, "fallback")).toBe(
      "Incorrect completion code.",
    );
  });

  it("falls back for validation lists, blank details and network errors", () => {
    expect(
      apiErrorMessage(
        { response: { data: { detail: [{ msg: "x" }] } } },
        "fallback",
      ),
    ).toBe("fallback");
    expect(
      apiErrorMessage({ response: { data: { detail: "  " } } }, "fallback"),
    ).toBe("fallback");
    expect(apiErrorMessage(new Error("Network Error"), "fallback")).toBe(
      "fallback",
    );
  });
});
