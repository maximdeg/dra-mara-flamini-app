import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { Appointment } from "../appointments/appointment";
import { InMemoryAppointmentRepository } from "../appointments/in-memory-appointment-repository";
import { InMemoryPatientAccessTokenRepository } from "./in-memory-patient-access-token-repository";
import {
  issuePatientAccess,
  resolvePatientAccess,
  type IssuePatientAccessDeps,
} from "./patient-access";

const PHONE = "+5493421112233";
const NOW = new Date("2026-12-03T15:00:00.000Z");

function appointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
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
    createdAt: "2026-12-01T12:00:00.000Z",
    ...overrides,
  };
}

async function setup() {
  const appointments = new InMemoryAppointmentRepository();
  await appointments.create(appointment());
  const tokens = new InMemoryPatientAccessTokenRepository();
  let clock = NOW;
  let counter = 0;
  const deps: IssuePatientAccessDeps = {
    appointments,
    tokens,
    now: () => clock,
    generateToken: () => `token-${++counter}`,
  };
  const advance = (minutes: number) => {
    clock = new Date(clock.getTime() + minutes * 60_000);
  };
  return { deps, tokens, advance, now: () => clock };
}

describe("issuePatientAccess", () => {
  it("issues a link for the phone when the last name matches, whatever the phone's spelling", async () => {
    const { deps } = await setup();

    const issued = await issuePatientAccess("0342 15 111-2233", "gomez", deps);

    expect(issued).toEqual({ token: "token-1", phone: PHONE, firstName: "Lucía" });
  });

  it("issues nothing for a wrong last name, an unknown phone or an unreadable phone", async () => {
    const { deps } = await setup();

    expect(await issuePatientAccess(PHONE, "Pérez", deps)).toBeNull();
    expect(await issuePatientAccess("+5493419998877", "Gómez", deps)).toBeNull();
    expect(await issuePatientAccess("hola", "Gómez", deps)).toBeNull();
  });

  it("stores only the token's hash, never the token itself", async () => {
    const { deps, tokens } = await setup();

    await issuePatientAccess(PHONE, "Gómez", deps);

    const hash = createHash("sha256").update("token-1").digest("hex");
    expect(await tokens.findByHash(hash)).not.toBeNull();
    expect(await tokens.findByHash("token-1")).toBeNull();
  });

  it("issues at most one link per phone every 10 minutes", async () => {
    const { deps, advance } = await setup();

    expect(await issuePatientAccess(PHONE, "Gómez", deps)).not.toBeNull();
    advance(9);
    expect(await issuePatientAccess(PHONE, "Gómez", deps)).toBeNull();
    advance(1);
    expect(await issuePatientAccess(PHONE, "Gómez", deps)).not.toBeNull();
  });

  it("issues at most five links per phone in 24 hours", async () => {
    const { deps, advance } = await setup();

    for (let i = 0; i < 5; i++) {
      expect(await issuePatientAccess(PHONE, "Gómez", deps)).not.toBeNull();
      advance(10);
    }
    expect(await issuePatientAccess(PHONE, "Gómez", deps)).toBeNull();

    // The first link was issued 24 hours ago: the window has room again.
    advance(24 * 60 - 50);
    expect(await issuePatientAccess(PHONE, "Gómez", deps)).not.toBeNull();
  });
});

describe("resolvePatientAccess", () => {
  it("opens the phone for 24 hours, as many times as needed", async () => {
    const { deps, advance } = await setup();
    await issuePatientAccess(PHONE, "Gómez", deps);

    expect(await resolvePatientAccess("token-1", deps)).toBe(PHONE);
    advance(24 * 60 - 1);
    expect(await resolvePatientAccess("token-1", deps)).toBe(PHONE);
  });

  it("refuses an expired or unknown token", async () => {
    const { deps, advance } = await setup();
    await issuePatientAccess(PHONE, "Gómez", deps);

    advance(24 * 60);
    expect(await resolvePatientAccess("token-1", deps)).toBeNull();
    expect(await resolvePatientAccess("made-up", deps)).toBeNull();
  });
});

describe("issuePatientAccess — greeting", () => {
  it("greets with the first name on the Patient's latest booking under that last name", async () => {
    const appointments = new InMemoryAppointmentRepository();
    await appointments.create(appointment({ id: "old", date: "2026-10-01", patientFirstName: "Lu" }));
    await appointments.create(appointment({ id: "new", date: "2026-12-20", patientFirstName: "Lucía" }));
    // A family member on the same phone, with another last name.
    await appointments.create(
      appointment({ id: "kid", date: "2026-12-30", patientFirstName: "Tomás", patientLastName: "Ruiz" }),
    );

    const issued = await issuePatientAccess(PHONE, "Gómez", {
      appointments,
      tokens: new InMemoryPatientAccessTokenRepository(),
      now: () => NOW,
    });

    expect(issued?.firstName).toBe("Lucía");
  });
});
