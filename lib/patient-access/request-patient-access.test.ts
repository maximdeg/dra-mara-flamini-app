import { describe, expect, it } from "vitest";
import type { Appointment } from "../appointments/appointment";
import { InMemoryAppointmentRepository } from "../appointments/in-memory-appointment-repository";
import {
  FakeWhatsAppSender,
  type WhatsAppSender,
} from "../notifications/whatsapp/whatsapp-sender";
import { InMemoryPatientAccessTokenRepository } from "./in-memory-patient-access-token-repository";
import { requestPatientAccess } from "./request-patient-access";

const PHONE = "+5493421112233";

async function deps(sender: WhatsAppSender = new FakeWhatsAppSender()) {
  const appointments = new InMemoryAppointmentRepository();
  await appointments.create({
    id: "a1",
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
    // Declined WhatsApp at booking: the link is still sent, since they asked.
    whatsappConsentAt: null,
    createdAt: "2026-12-01T12:00:00.000Z",
  } satisfies Appointment);
  return {
    appointments,
    tokens: new InMemoryPatientAccessTokenRepository(),
    sender,
    generateToken: () => "tok",
  };
}

describe("requestPatientAccess", () => {
  it("sends the link by WhatsApp when the phone and last name match", async () => {
    const sender = new FakeWhatsAppSender();

    await requestPatientAccess("342 15 111 2233", "Gomez", await deps(sender));

    expect(sender.sent).toHaveLength(1);
    expect(sender.last?.to).toBe(PHONE);
    expect(sender.last?.params[0]).toBe("Lucía");
    expect(sender.last?.params[1]).toMatch(/\/mis-turnos\/tok$/);
  });

  it("sends nothing when they don't match", async () => {
    const sender = new FakeWhatsAppSender();

    await requestPatientAccess(PHONE, "Pérez", await deps(sender));

    expect(sender.sent).toEqual([]);
  });

  it("never fails when WhatsApp does", async () => {
    const failing: WhatsAppSender = {
      send: () => Promise.reject(new Error("Meta is down")),
    };

    await expect(
      requestPatientAccess(PHONE, "Gómez", await deps(failing)),
    ).resolves.toBeUndefined();
  });
});
