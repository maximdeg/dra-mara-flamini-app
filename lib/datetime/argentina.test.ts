import { describe, expect, it } from "vitest";
import {
  minutesOfDayInArgentina,
  todayInArgentina,
  tomorrowInArgentina,
} from "./argentina";

describe("tomorrowInArgentina", () => {
  it("is the next Argentine calendar day at the 08:00 ART cron run (11:00 UTC)", () => {
    expect(tomorrowInArgentina(new Date("2026-11-02T11:00:00Z"))).toBe(
      "2026-11-03",
    );
  });

  it("follows the Argentine date, not UTC, in the hours after UTC midnight", () => {
    // 01:30 UTC on the 3rd is still 22:30 on the 2nd in Argentina.
    expect(tomorrowInArgentina(new Date("2026-11-03T01:30:00Z"))).toBe(
      "2026-11-03",
    );
  });

  it("rolls over months and years", () => {
    expect(tomorrowInArgentina(new Date("2026-11-30T11:00:00Z"))).toBe(
      "2026-12-01",
    );
    expect(tomorrowInArgentina(new Date("2026-12-31T11:00:00Z"))).toBe(
      "2027-01-01",
    );
  });
});

describe("todayInArgentina", () => {
  it("is the Argentine calendar date", () => {
    expect(todayInArgentina(new Date("2026-11-02T11:00:00Z"))).toBe("2026-11-02");
  });

  it("stays on the Argentine date after UTC midnight", () => {
    // 01:30 UTC on the 3rd is still 22:30 on the 2nd in Argentina.
    expect(todayInArgentina(new Date("2026-11-03T01:30:00Z"))).toBe("2026-11-02");
  });
});

describe("minutesOfDayInArgentina", () => {
  it("is the Argentine time of day in the morning", () => {
    // 13:05 UTC is 10:05 in Argentina.
    expect(minutesOfDayInArgentina(new Date("2026-11-02T13:05:00Z"))).toBe(
      10 * 60 + 5,
    );
  });

  it("stays on the Argentine evening after UTC midnight", () => {
    // 01:30 UTC on the 3rd is 22:30 on the 2nd in Argentina.
    expect(minutesOfDayInArgentina(new Date("2026-11-03T01:30:00Z"))).toBe(
      22 * 60 + 30,
    );
  });

  it("starts again from zero just after Argentine midnight", () => {
    // 03:10 UTC is 00:10 in Argentina.
    expect(minutesOfDayInArgentina(new Date("2026-11-03T03:10:00Z"))).toBe(10);
  });
});
