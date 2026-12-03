import { describe, expect, it } from "vitest";
import type { Appointment } from "../appointments/appointment";
import { InMemoryAppointmentRepository } from "../appointments/in-memory-appointment-repository";
import { myAppointments } from "./my-appointments";

const PHONE = "+5493421112233";
// 2026-12-03 12:00 in Argentina (UTC−3).
const NOW = new Date("2026-12-03T15:00:00.000Z");

function appointment(id: string, overrides: Partial<Appointment> = {}): Appointment {
  return {
    id,
    patientFirstName: "Lucía",
    patientLastName: "Gómez",
    patientPhone: PHONE,
    patientEmail: null,
    visitType: "Consultation",
    consultType: "FollowUp",
    practiceType: null,
    coverage: { kind: "health-insurance", name: "OSDE" },
    deposit: null,
    date: "2026-12-10",
    time: "09:30",
    status: "scheduled",
    whatsappSent: true,
    whatsappSentAt: null,
    whatsappMessageId: null,
    emailSent: false,
    emailSentAt: null,
    emailMessageId: null,
    createdAt: "2026-11-01T12:00:00.000Z",
    ...overrides,
  };
}

async function listFor(...appointments: Appointment[]) {
  const repository = new InMemoryAppointmentRepository();
  for (const a of appointments) await repository.create(a);
  return myAppointments(PHONE, { appointments: repository, now: () => NOW });
}

describe("myAppointments", () => {
  it("splits the phone's Appointments into upcoming (soonest first) and past (latest first)", async () => {
    const { upcoming, past } = await listFor(
      appointment("next-week", { date: "2026-12-10" }),
      appointment("tomorrow", { date: "2026-12-04" }),
      appointment("last-month", { date: "2026-11-03" }),
      appointment("last-week", { date: "2026-11-26" }),
    );

    expect(upcoming.map((v) => v.appointment.id)).toEqual(["tomorrow", "next-week"]);
    expect(past.map((v) => v.appointment.id)).toEqual(["last-week", "last-month"]);
    expect(past.every((v) => v.status === "completed")).toBe(true);
  });

  it("counts today's Appointment as upcoming until it starts", async () => {
    const { upcoming, past } = await listFor(
      appointment("later-today", { date: "2026-12-03", time: "15:00" }),
      appointment("this-morning", { date: "2026-12-03", time: "10:00" }),
    );

    expect(upcoming.map((v) => v.appointment.id)).toEqual(["later-today"]);
    expect(past.map((v) => v.appointment.id)).toEqual(["this-morning"]);
  });

  it("leaves Cancelled Appointments and other phones out", async () => {
    const { upcoming, past } = await listFor(
      appointment("kept"),
      appointment("cancelled", { status: "cancelled" }),
      appointment("other-phone", { patientPhone: "+5493419998877" }),
    );

    expect(upcoming.map((v) => v.appointment.id)).toEqual(["kept"]);
    expect(past).toEqual([]);
  });
});
