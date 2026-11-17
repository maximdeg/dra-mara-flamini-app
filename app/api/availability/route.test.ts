import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_VISIT_DURATIONS } from "@/lib/availability/visit-durations";
import type { AvailabilityDependencies } from "@/lib/availability/availability";
import { GET } from "./route";

// Every weekday worked 09:00–10:00, nothing booked, "today" Friday
// 2026-06-19 at 08:00 in Argentina. Same-day Booking is switched per test.
const setting = { sameDayBooking: false };

vi.mock("@/lib/availability/get-availability-deps", () => ({
  getAvailabilityDeps: async (): Promise<AvailabilityDependencies> => ({
    workSchedule: (
      ["monday", "tuesday", "wednesday", "thursday", "friday"] as const
    ).map((weekday) => ({
      weekday,
      isWorkingDay: true,
      ranges: [{ start: "09:00", end: "10:00" }],
    })),
    unavailableDays: [],
    scheduledIntervalsOn: () => [],
    visitDurations: DEFAULT_VISIT_DURATIONS,
    sameDayBooking: setting.sameDayBooking,
    now: () => new Date("2026-06-19T08:00:00-03:00"),
  }),
}));

function get(query: string) {
  return GET(new Request(`http://localhost/api/availability${query}`));
}

async function daysFor(kind: string): Promise<string[]> {
  const response = await get(`?kind=${kind}`);
  expect(response.status).toBe(200);
  return ((await response.json()) as { days: string[] }).days;
}

describe("GET /api/availability", () => {
  beforeEach(() => {
    setting.sameDayBooking = false;
  });

  it("refuses a request without a Visit Kind", async () => {
    const response = await get("");
    expect(response.status).toBe(400);
  });

  it("refuses an unknown Visit Kind", async () => {
    const response = await get("?kind=Consultation");
    expect(response.status).toBe(400);
  });

  it("returns the Booking Window for a Visit Kind, opening tomorrow", async () => {
    expect((await daysFor("Biopsy"))[0]).toBe("2026-06-22");
  });

  it("opens the Booking Window today with Same-day Booking on", async () => {
    setting.sameDayBooking = true;
    expect((await daysFor("Biopsy"))[0]).toBe("2026-06-19");
  });
});
