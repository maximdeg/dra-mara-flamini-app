import { describe, expect, it } from "vitest";
import { InMemoryNotificationOutbox } from "../notifications/in-memory-notification-outbox";
import { notifyCancellation } from "../notifications/notify-cancellation";
import { FakeNotificationSender } from "../notifications/sender";
import type { Appointment } from "./appointment";
import {
  cancel,
  patientCanCancel,
  startOf,
  type CancellationDependencies,
} from "./cancellation";
import { InMemoryAppointmentRepository } from "./in-memory-appointment-repository";

const now = new Date("2026-06-19T12:00:00-03:00"); // a Friday, Argentine noon

function appointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: "apt-1",
    patientFirstName: "Lucía",
    patientLastName: "Gómez",
    patientPhone: "3421112233",
    patientEmail: "lucia@example.com",
    visitType: "Consultation",
    consultType: "FirstVisit",
    practiceType: null,
    coverage: { kind: "health-insurance", name: "OSDE" },
    deposit: null,
    date: "2026-06-22",
    time: "09:30",
    status: "scheduled",
    whatsappSent: false,
    whatsappSentAt: null,
    whatsappMessageId: null,
    emailSent: false,
    emailSentAt: null,
    emailMessageId: null,
    createdAt: "2026-06-19T11:55:00.000Z",
    ...overrides,
  };
}

async function repoWith(
  appt: Appointment,
): Promise<InMemoryAppointmentRepository> {
  const repository = new InMemoryAppointmentRepository();
  await repository.create(appt);
  return repository;
}

function deps(
  repository: InMemoryAppointmentRepository,
  overrides: Partial<CancellationDependencies> = {},
): CancellationDependencies {
  return {
    repository,
    notifyCancellation: async () => {},
    sendCancellationEmail: async () => {},
    now: () => now,
    ...overrides,
  };
}

describe("startOf", () => {
  it("reads the Appointment's date and time on the Argentine clock", () => {
    // 10:00 in Argentina is 13:00 UTC, whatever zone the server runs in.
    expect(startOf({ date: "2026-06-22", time: "10:00" }).toISOString()).toBe(
      "2026-06-22T13:00:00.000Z",
    );
  });
});

describe("patientCanCancel", () => {
  // `now` is Friday 2026-06-19 at noon in Argentina.
  it("is true days before the start", () => {
    expect(patientCanCancel({ date: "2026-06-22", time: "09:30" }, now)).toBe(
      true,
    );
  });

  it("is true a minute before a start the same day", () => {
    expect(patientCanCancel({ date: "2026-06-19", time: "12:01" }, now)).toBe(
      true,
    );
  });

  it("is false at the start", () => {
    expect(patientCanCancel({ date: "2026-06-19", time: "12:00" }, now)).toBe(
      false,
    );
  });

  it("is false once the Appointment has started", () => {
    expect(patientCanCancel({ date: "2026-06-19", time: "09:30" }, now)).toBe(
      false,
    );
  });

  it("follows the Argentine clock, whatever the server's zone", () => {
    // 14:50 UTC is 11:50 in Argentina, ten minutes before a 12:00 start.
    expect(
      patientCanCancel(
        { date: "2026-06-19", time: "12:00" },
        new Date("2026-06-19T14:50:00Z"),
      ),
    ).toBe(true);
  });
});

describe("cancel", () => {
  it("lets a Patient cancel days before the start", async () => {
    const repository = await repoWith(appointment());

    const result = await cancel("apt-1", "patient", deps(repository));

    expect(result.ok).toBe(true);
    expect(result.ok && result.appointment.status).toBe("cancelled");
    expect((await repository.findById("apt-1"))?.status).toBe("cancelled");
  });

  it("lets a Patient cancel later the same day, before the start", async () => {
    const repository = await repoWith(
      appointment({ date: "2026-06-19", time: "12:30" }),
    );

    const result = await cancel("apt-1", "patient", deps(repository));

    expect(result.ok).toBe(true);
    expect((await repository.findById("apt-1"))?.status).toBe("cancelled");
  });

  it("blocks a Patient once the Appointment has started", async () => {
    const repository = await repoWith(
      appointment({ date: "2026-06-19", time: "09:30" }),
    );

    const result = await cancel("apt-1", "patient", deps(repository));

    expect(result).toEqual({ ok: false, rejection: "AppointmentStarted" });
    expect((await repository.findById("apt-1"))?.status).toBe("scheduled");
  });

  it("lets the Professional cancel after the start (no restriction)", async () => {
    const repository = await repoWith(
      appointment({ date: "2026-06-19", time: "09:30" }),
    );

    const result = await cancel("apt-1", "professional", deps(repository));

    expect(result.ok).toBe(true);
    expect((await repository.findById("apt-1"))?.status).toBe("cancelled");
  });

  it("rejects an unknown id", async () => {
    const result = await cancel(
      "missing",
      "patient",
      deps(new InMemoryAppointmentRepository()),
    );

    expect(result).toEqual({ ok: false, rejection: "NotFound" });
  });

  it("rejects an already-cancelled Appointment", async () => {
    const repository = await repoWith(appointment({ status: "cancelled" }));

    const result = await cancel("apt-1", "patient", deps(repository));

    expect(result).toEqual({ ok: false, rejection: "AlreadyCancelled" });
  });

  it("rejects a past (Completed) Appointment", async () => {
    const repository = await repoWith(appointment({ date: "2026-06-18" }));

    const result = await cancel("apt-1", "professional", deps(repository));

    expect(result).toEqual({ ok: false, rejection: "AlreadyCompleted" });
  });

  it("frees the Time Slot and frees a place under the per-phone cap", async () => {
    const repository = await repoWith(appointment());

    await cancel("apt-1", "patient", deps(repository));

    expect(await repository.scheduledIntervalsOn("2026-06-22")).toEqual([]);
    expect(await repository.findScheduledByPhone("3421112233")).toEqual([]);
  });

  it("enqueues a Cancellation Notice", async () => {
    const repository = await repoWith(appointment());
    const outbox = new InMemoryNotificationOutbox();

    await cancel(
      "apt-1",
      "patient",
      deps(repository, {
        notifyCancellation: (a) =>
          notifyCancellation(a, {
            outbox,
            sender: new FakeNotificationSender(),
          }),
      }),
    );

    const entries = outbox.all();
    expect(entries).toHaveLength(1);
    expect(entries[0].notification.kind).toBe("cancellation-notice");
    expect(entries[0].status).toBe("sent");
  });

  it.each([["patient"], ["professional"]] as const)(
    "sends the Cancellation Notice with the %s as the cancelling actor",
    async (actor) => {
      const repository = await repoWith(appointment());
      let notifiedActor: string | null = null;

      await cancel(
        "apt-1",
        actor,
        deps(repository, {
          notifyCancellation: async (_appointment, a) => {
            notifiedActor = a;
          },
        }),
      );

      expect(notifiedActor).toBe(actor);
    },
  );

  it("still cancels when the Cancellation Notice fails (decoupled — ADR-0001)", async () => {
    const repository = await repoWith(appointment());

    const result = await cancel(
      "apt-1",
      "patient",
      deps(repository, {
        notifyCancellation: async () => {
          throw new Error("whatsapp down");
        },
      }),
    );

    expect(result.ok).toBe(true);
    expect((await repository.findById("apt-1"))?.status).toBe("cancelled");
  });

  it("sends a Cancellation email with the cancelling actor", async () => {
    const repository = await repoWith(appointment());
    let emailedActor: string | null = null;

    await cancel(
      "apt-1",
      "professional",
      deps(repository, {
        sendCancellationEmail: async (_appointment, actor) => {
          emailedActor = actor;
        },
      }),
    );

    expect(emailedActor).toBe("professional");
  });

  it("still cancels when the Cancellation email fails (decoupled — ADR-0001)", async () => {
    const repository = await repoWith(appointment());

    const result = await cancel(
      "apt-1",
      "patient",
      deps(repository, {
        sendCancellationEmail: async () => {
          throw new Error("smtp down");
        },
      }),
    );

    expect(result.ok).toBe(true);
    expect((await repository.findById("apt-1"))?.status).toBe("cancelled");
  });
});
