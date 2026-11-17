import { beforeEach, describe, expect, it, vi } from "vitest";
import { InMemoryAppointmentRepository } from "../appointments/in-memory-appointment-repository";
import { InMemoryBookingWindowLengthRepository } from "./in-memory-booking-window-length-repository";
import { InMemoryUnavailableDaysRepository } from "./in-memory-unavailable-days-repository";
import { InMemoryVisitDurationsRepository } from "./in-memory-visit-durations-repository";
import { InMemoryWorkScheduleRepository } from "./in-memory-work-schedule-repository";

const settings = { current: new InMemoryBookingWindowLengthRepository() };

vi.mock("../appointments/get-appointment-repository", () => ({
  getAppointmentRepository: async () => new InMemoryAppointmentRepository(),
}));
vi.mock("./get-work-schedule-repository", () => ({
  getWorkScheduleRepository: async () => new InMemoryWorkScheduleRepository(),
}));
vi.mock("./get-unavailable-days-repository", () => ({
  getUnavailableDaysRepository: async () =>
    new InMemoryUnavailableDaysRepository(),
}));
vi.mock("./get-visit-durations-repository", () => ({
  getVisitDurationsRepository: async () =>
    new InMemoryVisitDurationsRepository(),
}));
vi.mock("./get-booking-window-length-repository", () => ({
  getBookingWindowLengthRepository: async () => settings.current,
}));

const { getAvailabilityDeps } = await import("./get-availability-deps");

describe("getAvailabilityDeps", () => {
  beforeEach(() => {
    settings.current = new InMemoryBookingWindowLengthRepository();
  });

  it("leaves Same-day Booking off until the Professional turns it on", async () => {
    expect((await getAvailabilityDeps()).sameDayBooking).toBe(false);
  });

  it("passes the saved Same-day Booking setting to Availability", async () => {
    await settings.current.saveSameDayBooking(true);
    expect((await getAvailabilityDeps()).sameDayBooking).toBe(true);
  });

  it("passes the saved Booking Window length to Availability", async () => {
    await settings.current.save(90);
    expect((await getAvailabilityDeps()).bookingWindowDays).toBe(90);
  });
});
