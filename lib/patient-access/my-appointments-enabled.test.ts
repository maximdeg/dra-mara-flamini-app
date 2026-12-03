import { describe, expect, it } from "vitest";
import { myAppointmentsEnabled } from "./my-appointments-enabled";

describe("myAppointmentsEnabled", () => {
  it("is off when the flag is missing or empty", () => {
    expect(myAppointmentsEnabled({})).toBe(false);
    expect(myAppointmentsEnabled({ MY_APPOINTMENTS_ENABLED: "" })).toBe(false);
  });

  it('is off for anything other than exactly "true"', () => {
    for (const value of ["false", "TRUE", "1"]) {
      expect(myAppointmentsEnabled({ MY_APPOINTMENTS_ENABLED: value })).toBe(
        false,
      );
    }
  });

  it('is on for "true"', () => {
    expect(myAppointmentsEnabled({ MY_APPOINTMENTS_ENABLED: "true" })).toBe(true);
  });
});
