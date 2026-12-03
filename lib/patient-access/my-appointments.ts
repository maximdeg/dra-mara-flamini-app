import type { AppointmentView } from "../appointments/appointment-listing";
import type { AppointmentRepository } from "../appointments/appointment-repository";
import { patientCanCancel } from "../appointments/cancellation";
import { statusOf } from "../appointments/status";

export interface MyAppointments {
  /** Scheduled, start still ahead: soonest first. */
  upcoming: AppointmentView[];
  /** Already started or Completed: latest first. */
  past: AppointmentView[];
}

export interface MyAppointmentsDeps {
  appointments: Pick<AppointmentRepository, "findByPhone">;
  now?: () => Date;
}

/**
 * What a Patient Access Link shows: the phone's Appointments, Cancelled ones
 * left out (CONTEXT.md). An Appointment stays upcoming until its start on the
 * Argentine clock, the same moment the Patient can no longer cancel it online,
 * so every upcoming one links to a cita page that still lets them cancel.
 */
export async function myAppointments(
  phone: string,
  deps: MyAppointmentsDeps,
): Promise<MyAppointments> {
  const now = (deps.now ?? (() => new Date()))();
  const views = (await deps.appointments.findByPhone(phone))
    .map((appointment) => ({ appointment, status: statusOf(appointment, now) }))
    .filter((view) => view.status !== "cancelled");

  const upcoming = views.filter(
    (v) => v.status === "scheduled" && patientCanCancel(v.appointment, now),
  );
  const past = views.filter((v) => !upcoming.includes(v)).reverse();
  return { upcoming, past };
}
