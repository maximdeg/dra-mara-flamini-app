import type { Appointment } from "./appointment";

/**
 * Finding a Patient by what the Professional types into the Turnos search.
 *
 * There is no Patient entity (ADR-0002), so a "Patient" is matched on the
 * identification each Appointment carries. Names are compared loosely, the way
 * people remember them: case, accents and extra spaces never matter. Every
 * typed word must appear somewhere in "first last", so "mar per" finds María
 * Pérez. A search with digits also matches the phone, whatever separators were
 * typed.
 */

/** Lower case, accents stripped, whitespace collapsed and trimmed. */
export function normalizeName(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function digitsOf(text: string): string {
  return text.replace(/\D/g, "");
}

export function matchesPatient(
  search: string,
  patient: Pick<
    Appointment,
    "patientFirstName" | "patientLastName" | "patientPhone"
  >,
): boolean {
  const words = normalizeName(search);
  if (words === "") return true;

  const fullName = normalizeName(
    `${patient.patientFirstName} ${patient.patientLastName}`,
  );
  if (words.split(" ").every((word) => fullName.includes(word))) return true;

  const digits = digitsOf(search);
  return digits !== "" && digitsOf(patient.patientPhone).includes(digits);
}

/**
 * Whether any of a phone's Appointments carries the last name a Patient typed
 * on Ver mis turnos. The whole last name must match, though loosely (case,
 * accents, spaces), so a stranger can't fish with a couple of letters.
 */
export function hasLastName(
  appointments: Pick<Appointment, "patientLastName">[],
  lastName: string,
): boolean {
  return withLastName(appointments, lastName).length > 0;
}

/** The Appointments carrying that last name, matched as in hasLastName. */
export function withLastName<T extends Pick<Appointment, "patientLastName">>(
  appointments: T[],
  lastName: string,
): T[] {
  const typed = normalizeName(lastName);
  if (typed === "") return [];
  return appointments.filter((a) => normalizeName(a.patientLastName) === typed);
}
