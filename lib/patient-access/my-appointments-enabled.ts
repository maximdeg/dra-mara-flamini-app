/**
 * Whether Ver mis turnos is live: the header button, the request page and the
 * list page. The `patient_appointments_link` template is in review at Meta and
 * sends to it are rejected until it is approved, so everything stays hidden
 * until this is on. On only when the value is exactly "true". Temporary:
 * remove it once the template is live, like the reminders flag.
 */
export function myAppointmentsEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return env.MY_APPOINTMENTS_ENABLED === "true";
}
