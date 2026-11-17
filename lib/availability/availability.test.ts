import { describe, expect, it, vi } from "vitest";
import {
  availableTimesFor,
  bookingWindow,
  classifyBookingDateTime,
  type AvailabilityDependencies,
} from "./availability";
import { DEFAULT_VISIT_DURATIONS } from "./visit-durations";
import type { WorkSchedule } from "./work-schedule";

// A schedule where every weekday is worked 09:00–10:00 — handy for isolating
// the calendar exclusions from the slot math.
const everyDayNineToTen: WorkSchedule = (
  [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
  ] as const
).map((weekday) => ({
  weekday,
  isWorkingDay: true,
  ranges: [{ start: "09:00", end: "10:00" }],
}));

function deps(
  overrides: Partial<AvailabilityDependencies> = {},
): AvailabilityDependencies {
  return {
    workSchedule: everyDayNineToTen,
    unavailableDays: [],
    scheduledIntervalsOn: () => [],
    visitDurations: DEFAULT_VISIT_DURATIONS,
    // Friday 2026-06-19, 08:00 in Argentina — before every date tested.
    now: () => new Date("2026-06-19T08:00:00-03:00"),
    ...overrides,
  };
}

describe("availableTimesFor", () => {
  it("offers back-to-back starts where the whole Appointment fits the range", async () => {
    // 2026-06-22 is a Monday; 09:00–10:00 with 20-minute Appointments.
    expect(await availableTimesFor("2026-06-22", "FirstVisit", deps())).toEqual(
      ["09:00", "09:20", "09:40"],
    );
  });

  it("returns no slots on a weekend", async () => {
    // 2026-06-20 is a Saturday.
    expect(await availableTimesFor("2026-06-20", "FirstVisit", deps())).toEqual(
      [],
    );
  });

  it("returns no slots on a fixed holiday (Christmas)", async () => {
    expect(await availableTimesFor("2026-12-25", "FirstVisit", deps())).toEqual(
      [],
    );
  });

  it("returns no slots on an Unavailable Day", async () => {
    expect(
      await availableTimesFor(
        "2026-06-22",
        "FirstVisit",
        deps({ unavailableDays: ["2026-06-22"] }),
      ),
    ).toEqual([]);
  });

  it("returns no slots on a non-working weekday", async () => {
    const mondayOff: WorkSchedule = everyDayNineToTen.map((d) =>
      d.weekday === "monday" ? { ...d, isWorkingDay: false } : d,
    );
    expect(
      await availableTimesFor(
        "2026-06-22",
        "FirstVisit",
        deps({ workSchedule: mondayOff }),
      ),
    ).toEqual([]);
  });

  it("removes every start that would overlap a Scheduled Appointment", async () => {
    expect(
      await availableTimesFor(
        "2026-06-22",
        "FirstVisit",
        deps({
          scheduledIntervalsOn: () => [{ time: "09:20", durationMinutes: 20 }],
        }),
      ),
    ).toEqual(["09:00", "09:40"]);
  });
});

describe("Today's Time Slots need half an hour's notice", () => {
  // Every day worked 10:00–11:00 with 10-minute Appointments: 10:00, 10:10, …
  const tenToEleven: WorkSchedule = everyDayNineToTen.map((day) => ({
    ...day,
    ranges: [{ start: "10:00", end: "11:00" }],
  }));
  const tenMinutes = { ...DEFAULT_VISIT_DURATIONS, FirstVisit: 10 };
  const at = (time: string) => () => new Date(`2026-06-19T${time}:00-03:00`);
  const today = "2026-06-19"; // a Friday
  const timesAt = (time: string, date = today) =>
    availableTimesFor(
      date,
      "FirstVisit",
      deps({ workSchedule: tenToEleven, visitDurations: tenMinutes, now: at(time) }),
    );

  it("drops starts less than 30 minutes away (at 10:05, 10:30 goes, 10:40 stays)", async () => {
    expect(await timesAt("10:05")).toEqual(["10:40", "10:50"]);
  });

  it("keeps a start exactly 30 minutes away", async () => {
    expect(await timesAt("10:10")).toEqual(["10:40", "10:50"]);
  });

  it("offers nothing once every start is under 30 minutes away", async () => {
    expect(await timesAt("10:25")).toEqual([]);
  });

  it("follows the Argentine time of day, whatever the server's zone", async () => {
    // 13:05 UTC is 10:05 in Argentina.
    expect(
      await availableTimesFor(
        today,
        "FirstVisit",
        deps({
          workSchedule: tenToEleven,
          visitDurations: tenMinutes,
          now: () => new Date("2026-06-19T13:05:00Z"),
        }),
      ),
    ).toEqual(["10:40", "10:50"]);
  });

  it("offers nothing on a date that has already passed", async () => {
    expect(await timesAt("10:05", "2026-06-18")).toEqual([]);
  });

  it("leaves a later date's starts untouched", async () => {
    expect(await timesAt("10:05", "2026-06-22")).toEqual([
      "10:00",
      "10:10",
      "10:20",
      "10:30",
      "10:40",
      "10:50",
    ]);
  });
});

describe("bookingWindow", () => {
  const now = () => new Date("2026-06-19T08:00:00-03:00"); // a Friday

  it("opens tomorrow and never offers the same day", async () => {
    const days = await bookingWindow("FirstVisit", deps({ now }));
    expect(days).not.toContain("2026-06-19"); // today
    expect(days.every((d) => d > "2026-06-19")).toBe(true);
  });

  it("follows the Argentine date late in the evening, after UTC midnight", async () => {
    // 22:00 on Friday the 19th in Argentina is already 01:00 Saturday in UTC.
    const lateFriday = () => new Date("2026-06-20T01:00:00Z");
    const days = await bookingWindow("FirstVisit", deps({ now: lateFriday }));
    expect(days[0]).toBe("2026-06-22");
    // 30 days after Friday the 19th, not after Saturday the 20th.
    expect(days.at(-1)).toBe("2026-07-17");
    expect(days).not.toContain("2026-07-20");
  });

  it("excludes weekends, and the earliest open day is the following Monday", async () => {
    const days = await bookingWindow("FirstVisit", deps({ now }));
    // Sat 20th and Sun 21st are weekends; Mon 22nd is the first bookable day.
    expect(days).not.toContain("2026-06-20");
    expect(days).not.toContain("2026-06-21");
    expect(days[0]).toBe("2026-06-22");
  });

  it("stays within 30 days ahead by default", async () => {
    const days = await bookingWindow("FirstVisit", deps({ now }));
    expect(days.every((d) => d <= "2026-07-19")).toBe(true);
  });

  it("excludes days with no remaining Time Slots (fully booked)", async () => {
    // Monday the 22nd fits three back-to-back Appointments; book them all.
    const days = await bookingWindow(
      "FirstVisit",
      deps({
        now,
        scheduledIntervalsOn: (date) =>
          date === "2026-06-22"
            ? ["09:00", "09:20", "09:40"].map((time) => ({
                time,
                durationMinutes: 20,
              }))
            : [],
      }),
    );
    expect(days).not.toContain("2026-06-22");
    expect(days).toContain("2026-06-23"); // Tuesday still open
  });
});

describe("classifyBookingDateTime", () => {
  const now = () => new Date("2026-06-19T08:00:00-03:00"); // a Friday

  it("returns 'ok' for a free slot on a bookable day", async () => {
    expect(
      await classifyBookingDateTime(
        "2026-06-22",
        "09:20",
        "FirstVisit",
        deps({ now }),
      ),
    ).toBe("ok");
  });

  it("returns 'outside-window' for the same day (no same-day booking)", async () => {
    expect(
      await classifyBookingDateTime(
        "2026-06-19",
        "09:20",
        "FirstVisit",
        deps({ now }),
      ),
    ).toBe("outside-window");
  });

  it("returns 'outside-window' beyond 30 days ahead", async () => {
    expect(
      await classifyBookingDateTime(
        "2026-08-01",
        "09:20",
        "FirstVisit",
        deps({ now }),
      ),
    ).toBe("outside-window");
  });

  it("returns 'outside-window' on a weekend", async () => {
    expect(
      await classifyBookingDateTime(
        "2026-06-20",
        "09:20",
        "FirstVisit",
        deps({ now }),
      ),
    ).toBe("outside-window");
  });

  it("returns 'slot-taken' when the chosen time is already booked", async () => {
    expect(
      await classifyBookingDateTime(
        "2026-06-22",
        "09:20",
        "FirstVisit",
        deps({
          now,
          scheduledIntervalsOn: () => [{ time: "09:20", durationMinutes: 20 }],
        }),
      ),
    ).toBe("slot-taken");
  });
});

describe("Starts stepped by the Visit Duration", () => {
  it("offers back-to-back starts, one Appointment after another", async () => {
    // The Professional's Tuesday: 13:40–14:20 with 20-minute Electrocoagulación.
    // 2026-10-27 is a Tuesday.
    const times = await availableTimesFor(
      "2026-10-27",
      "Electrocoagulation",
      deps({
        workSchedule: everyDayNineToTen.map((d) => ({
          ...d,
          ranges: [{ start: "13:40", end: "14:20" }],
        })),
      }),
    );
    expect(times).toEqual(["13:40", "14:00"]);
  });

  it("follows a longer Appointment of another kind without a gap", async () => {
    // A 30-minute Biopsia booked at 09:00; the next 20-minute Follow-up
    // starts when it ends.
    const times = await availableTimesFor(
      "2026-06-22",
      "FollowUp",
      deps({
        scheduledIntervalsOn: () => [{ time: "09:00", durationMinutes: 30 }],
      }),
    );
    expect(times).toEqual(["09:30"]);
  });
});

describe("Range edges and bookings", () => {
  const monday = "2026-06-22";

  it("resumes right where a booked Appointment ends", async () => {
    const times = await availableTimesFor(
      monday,
      "FirstVisit",
      deps({
        workSchedule: everyDayNineToTen.map((d) => ({
          ...d,
          ranges: [{ start: "08:30", end: "10:00" }],
        })),
        scheduledIntervalsOn: () => [{ time: "09:00", durationMinutes: 20 }],
      }),
    );
    // 08:50 would run into 09:00–09:20, so the next start is 09:20 — not
    // 09:30, which would leave a gap after the booking.
    expect(times).toEqual(["08:30", "09:20", "09:40"]);
  });

  it("never combines touching ranges", async () => {
    const times = await availableTimesFor(
      monday,
      "FirstVisit",
      deps({
        workSchedule: everyDayNineToTen.map((d) => ({
          ...d,
          ranges: [
            { start: "09:00", end: "09:30" },
            { start: "09:30", end: "10:00" },
          ],
        })),
      }),
    );
    // 09:20 would end at 09:40, crossing from one range into the next.
    expect(times).toEqual(["09:00", "09:30"]);
  });

  it("steps an off-grid legacy range from its own start", async () => {
    const times = await availableTimesFor(
      monday,
      "FirstVisit",
      deps({
        workSchedule: everyDayNineToTen.map((d) => ({
          ...d,
          ranges: [{ start: "09:05", end: "09:45" }],
        })),
      }),
    );
    expect(times).toEqual(["09:05", "09:25"]);
  });
});

describe("Durations per Visit Kind", () => {
  const monday = "2026-06-22";
  const longBiopsy = { ...DEFAULT_VISIT_DURATIONS, Biopsy: 40 };

  it("offers a long kind only starts where it ends by the range end", async () => {
    expect(
      await availableTimesFor(
        monday,
        "Biopsy",
        deps({ visitDurations: longBiopsy }),
      ),
    ).toEqual(["09:00"]);
  });

  it("keeps a short kind's starts unchanged by another kind's duration", async () => {
    expect(
      await availableTimesFor(
        monday,
        "FollowUp",
        deps({ visitDurations: longBiopsy }),
      ),
    ).toEqual(["09:00", "09:20", "09:40"]);
  });

  it("blocks every overlapping start for all kinds while a long Appointment is booked", async () => {
    const booked = deps({
      visitDurations: longBiopsy,
      scheduledIntervalsOn: () => [{ time: "09:10", durationMinutes: 40 }],
    });
    // 09:10–09:50 is taken in a 09:00–10:00 range: 09:00 would run into it,
    // and 09:50 would end at 10:10, past the range — no 20-minute start fits.
    expect(await availableTimesFor(monday, "FollowUp", booked)).toEqual([]);
  });
});

describe("Availability per Visit Kind", () => {
  // Mondays: consults in the morning, procedures in the afternoon. Every other
  // weekday (Tue–Fri) worked 09:00–10:00 for every kind.
  const split: WorkSchedule = everyDayNineToTen.map((day) =>
    day.weekday === "monday"
      ? {
          ...day,
          ranges: [
            { start: "09:00", end: "09:40", kinds: ["FirstVisit", "FollowUp"] },
            {
              start: "16:00",
              end: "16:40",
              kinds: ["Cryosurgery", "Electrocoagulation", "Biopsy"],
            },
          ],
        }
      : day,
  );
  const now = () => new Date("2026-06-19T12:00:00-03:00"); // a Friday

  it("offers a kind only the times of ranges that accept it", async () => {
    const monday = "2026-06-22";
    expect(
      await availableTimesFor(
        monday,
        "FollowUp",
        deps({ workSchedule: split }),
      ),
    ).toEqual(["09:00", "09:20"]);
    expect(
      await availableTimesFor(monday, "Biopsy", deps({ workSchedule: split })),
    ).toEqual(["16:00", "16:20"]);
  });

  it("leaves a day out of a kind's Booking Window when no range accepts it", async () => {
    const onlyConsultsOnMonday = split.map((day) =>
      day.weekday === "monday"
        ? { ...day, ranges: [day.ranges[0]] }
        : { ...day, isWorkingDay: false, ranges: [] },
    );

    expect(
      await bookingWindow(
        "FirstVisit",
        deps({ workSchedule: onlyConsultsOnMonday, now }),
      ),
    ).toContain("2026-06-22");
    expect(
      await bookingWindow(
        "Biopsy",
        deps({ workSchedule: onlyConsultsOnMonday, now }),
      ),
    ).toEqual([]);
  });

  it("refuses a time offered only to another kind", async () => {
    expect(
      await classifyBookingDateTime(
        "2026-06-22",
        "09:00",
        "Biopsy",
        deps({ workSchedule: split, now }),
      ),
    ).toBe("slot-taken");
  });

  it("treats a day closed to the kind as outside its Booking Window", async () => {
    const consultsOnly = split.map((day) =>
      day.weekday === "monday" ? { ...day, ranges: [day.ranges[0]] } : day,
    );
    expect(
      await classifyBookingDateTime(
        "2026-06-22",
        "16:00",
        "Biopsy",
        deps({ workSchedule: consultsOnly, now }),
      ),
    ).toBe("outside-window");
  });
});

describe("Booking Window length set by the Professional", () => {
  const now = () => new Date("2026-06-19T08:00:00-03:00"); // a Friday

  it("offers dates up to the configured number of days ahead", async () => {
    const days = await bookingWindow(
      "FirstVisit",
      deps({ now, bookingWindowDays: 90 }),
    );
    // Thursday 2026-09-17 is 90 days ahead; Friday the 18th is 91.
    expect(days.at(-1)).toBe("2026-09-17");
  });

  it("accepts the last day of a longer window and refuses the day after", async () => {
    const longWindow = deps({ now, bookingWindowDays: 90 });
    expect(
      await classifyBookingDateTime(
        "2026-09-17",
        "09:20",
        "FirstVisit",
        longWindow,
      ),
    ).toBe("ok");
    expect(
      await classifyBookingDateTime(
        "2026-09-18",
        "09:20",
        "FirstVisit",
        longWindow,
      ),
    ).toBe("outside-window");
  });

  it("refuses a date a shorter window no longer reaches", async () => {
    const shortWindow = deps({ now, bookingWindowDays: 14 });
    // Friday 2026-07-03 is 14 days ahead; Monday the 6th is beyond it.
    expect(
      await classifyBookingDateTime(
        "2026-07-03",
        "09:20",
        "FirstVisit",
        shortWindow,
      ),
    ).toBe("ok");
    expect(
      await classifyBookingDateTime(
        "2026-07-06",
        "09:20",
        "FirstVisit",
        shortWindow,
      ),
    ).toBe("outside-window");
    expect((await bookingWindow("FirstVisit", shortWindow)).at(-1)).toBe(
      "2026-07-03",
    );
  });
});

describe("Booking Window read in one go", () => {
  const now = () => new Date("2026-06-19T08:00:00-03:00"); // a Friday
  const fullMonday = ["09:00", "09:20", "09:40"].map((time) => ({
    time,
    durationMinutes: 20,
  }));

  it("reads the whole window's bookings once, not once per day", async () => {
    const rangeRead = vi.fn(() => ({ "2026-06-22": fullMonday }));
    const perDayRead = vi.fn(() => []);

    await bookingWindow(
      "FirstVisit",
      deps({
        now,
        bookingWindowDays: 90,
        scheduledIntervalsOn: perDayRead,
        scheduledIntervalsBetween: rangeRead,
      }),
    );

    expect(rangeRead).toHaveBeenCalledTimes(1);
    expect(rangeRead).toHaveBeenCalledWith("2026-06-20", "2026-09-17");
    expect(perDayRead).not.toHaveBeenCalled();
  });

  it("opens the same days as reading each day", async () => {
    const perDay = await bookingWindow(
      "FirstVisit",
      deps({
        now,
        scheduledIntervalsOn: (date) =>
          date === "2026-06-22" ? fullMonday : [],
      }),
    );
    const inOneGo = await bookingWindow(
      "FirstVisit",
      deps({
        now,
        scheduledIntervalsBetween: () => ({ "2026-06-22": fullMonday }),
      }),
    );

    expect(inOneGo).toEqual(perDay);
    expect(inOneGo).not.toContain("2026-06-22");
  });
});

describe("Same-day Booking switched on by the Professional", () => {
  // Friday 2026-06-19, worked 09:00–10:00 like every day.
  const at = (time: string) => () => new Date(`2026-06-19T${time}:00-03:00`);
  const today = "2026-06-19";

  it("keeps today out of the Booking Window while it is off", async () => {
    const days = await bookingWindow("FirstVisit", deps({ now: at("08:00") }));
    expect(days).not.toContain(today);
  });

  it("opens the Booking Window today when it is on", async () => {
    const days = await bookingWindow(
      "FirstVisit",
      deps({ now: at("08:00"), sameDayBooking: true }),
    );
    expect(days[0]).toBe(today);
  });

  it("leaves today out once no start half an hour ahead remains", async () => {
    // At 09:15 the last start, 09:40, is only 25 minutes away.
    const days = await bookingWindow(
      "FirstVisit",
      deps({ now: at("09:15"), sameDayBooking: true }),
    );
    expect(days).not.toContain(today);
    expect(days[0]).toBe("2026-06-22");
  });

  it("leaves today out when it is fully booked", async () => {
    const days = await bookingWindow(
      "FirstVisit",
      deps({
        now: at("08:00"),
        sameDayBooking: true,
        scheduledIntervalsOn: (date) =>
          date === today
            ? [{ time: "09:00", durationMinutes: 60 }]
            : [],
      }),
    );
    expect(days).not.toContain(today);
  });

  it("reads today's bookings in the one range-wide read", async () => {
    const days = await bookingWindow(
      "FirstVisit",
      deps({
        now: at("08:00"),
        sameDayBooking: true,
        scheduledIntervalsBetween: (from) => {
          expect(from).toBe(today);
          return { [today]: [{ time: "09:00", durationMinutes: 60 }] };
        },
      }),
    );
    expect(days).not.toContain(today);
  });

  it("still ends the window the Booking Window length after today", async () => {
    const days = await bookingWindow(
      "FirstVisit",
      deps({ now: at("08:00"), sameDayBooking: true, bookingWindowDays: 90 }),
    );
    // Thursday 2026-09-17 is 90 days ahead; Friday the 18th is 91.
    expect(days.at(-1)).toBe("2026-09-17");
  });

  it("accepts a start today at least half an hour ahead", async () => {
    expect(
      await classifyBookingDateTime(
        today,
        "09:40",
        "FirstVisit",
        deps({ now: at("09:05"), sameDayBooking: true }),
      ),
    ).toBe("ok");
  });

  it("refuses a start today under half an hour away as taken", async () => {
    expect(
      await classifyBookingDateTime(
        today,
        "09:20",
        "FirstVisit",
        deps({ now: at("09:05"), sameDayBooking: true }),
      ),
    ).toBe("slot-taken");
  });

  it("refuses today as outside the window while it is off", async () => {
    expect(
      await classifyBookingDateTime(
        today,
        "09:40",
        "FirstVisit",
        deps({ now: at("08:00") }),
      ),
    ).toBe("outside-window");
  });
});
