import { describe, expect, it } from "vitest";
import { hasLastName, matchesPatient, normalizeName } from "./patient-match";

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

describe("hasLastName", () => {
  const appointments = [
    { patientLastName: "Gómez" },
    { patientLastName: "De la  Fuente" },
  ];

  it("matches a typed last name ignoring case, accents and extra spaces", () => {
    expect(hasLastName(appointments, "GOMEZ")).toBe(true);
    expect(hasLastName(appointments, " de la fuente ")).toBe(true);
  });

  it("needs the whole last name, not a part of it", () => {
    expect(hasLastName(appointments, "gom")).toBe(false);
    expect(hasLastName(appointments, "fuente")).toBe(false);
  });

  it("never matches a blank last name or no Appointments", () => {
    expect(hasLastName(appointments, "  ")).toBe(false);
    expect(hasLastName([], "gomez")).toBe(false);
  });
});
