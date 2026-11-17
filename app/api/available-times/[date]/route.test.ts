import { describe, expect, it, vi } from "vitest";
import { DEFAULT_VISIT_DURATIONS } from "@/lib/availability/visit-durations";
import type { AvailabilityDependencies } from "@/lib/availability/availability";
import { GET } from "./route";

// Mondays and Fridays worked 09:00–10:00, with 09:20 booked. "Now" is
// Friday 2026-06-19 at 09:05 in Argentina.
vi.mock("@/lib/availability/get-availability-deps", () => ({
  getAvailabilityDeps: async (): Promise<AvailabilityDependencies> => ({
    workSchedule: (["monday", "friday"] as const).map((weekday) => ({
      weekday,
      isWorkingDay: true,
      ranges: [{ start: "09:00", end: "10:00" }],
    })),
    unavailableDays: [],
    scheduledIntervalsOn: () => [{ time: "09:20", durationMinutes: 20 }],
    visitDurations: DEFAULT_VISIT_DURATIONS,
    now: () => new Date("2026-06-19T09:05:00-03:00"),
  }),
}));

function get(date: string, query: string) {
  return GET(
    new Request(`http://localhost/api/available-times/${date}${query}`),
    { params: Promise.resolve({ date }) },
  );
}

async function timesOn(date: string): Promise<string[]> {
  const response = await get(date, "?kind=FollowUp");
  expect(response.status).toBe(200);
  return ((await response.json()) as { times: string[] }).times;
}

describe("GET /api/available-times/[date]", () => {
  it("refuses a request without a valid Visit Kind", async () => {
    expect((await get("2026-06-22", "")).status).toBe(400);
    expect((await get("2026-06-22", "?kind=nope")).status).toBe(400);
  });

  it("returns the free Time Slots on the date for a Visit Kind", async () => {
    expect(await timesOn("2026-06-22")).toEqual(["09:00", "09:40"]);
  });

  it("returns only today's starts at least half an hour ahead", async () => {
    // At 09:05, 09:00 has passed and 09:20 is booked; 09:40 is 35 minutes away.
    expect(await timesOn("2026-06-19")).toEqual(["09:40"]);
  });

  it("returns no Time Slots for a date already past", async () => {
    expect(await timesOn("2026-06-15")).toEqual([]);
  });
});
