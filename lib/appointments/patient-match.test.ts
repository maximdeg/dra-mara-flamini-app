import { describe, expect, it } from "vitest";
import { matchesPatient, normalizeName } from "./patient-match";

const maria = {
  patientFirstName: "María José",
  patientLastName: "Pérez",
  patientPhone: "+5493415551234",
};

describe("normalizeName", () => {
  it("lower-cases, strips accents and collapses whitespace", () => {
    expect(normalizeName("  María   PÉREZ ")).toBe("maria perez");
  });
});

describe("matchesPatient", () => {
  it("matches everything when the search is empty or blank", () => {
    expect(matchesPatient("", maria)).toBe(true);
    expect(matchesPatient("   ", maria)).toBe(true);
  });

  it("matches a part of the first or last name, ignoring case and accents", () => {
    expect(matchesPatient("perez", maria)).toBe(true);
    expect(matchesPatient("MARIA", maria)).toBe(true);
    expect(matchesPatient("jos", maria)).toBe(true);
  });

  it("needs every word to appear somewhere in the full name", () => {
    expect(matchesPatient("mar per", maria)).toBe(true);
    expect(matchesPatient("mar gomez", maria)).toBe(false);
  });

  it("does not match an unrelated name", () => {
    expect(matchesPatient("lucia", maria)).toBe(false);
  });

  it("matches digits typed in any format against the phone", () => {
    expect(matchesPatient("555 1234", maria)).toBe(true);
    expect(matchesPatient("341-555", maria)).toBe(true);
    expect(matchesPatient("999", maria)).toBe(false);
  });

  it("does not match a phone search against a Patient with no phone", () => {
    expect(matchesPatient("1234", { ...maria, patientPhone: "" })).toBe(false);
  });
});
