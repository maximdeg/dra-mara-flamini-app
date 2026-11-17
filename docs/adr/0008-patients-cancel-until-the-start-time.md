# Patients cancel online until the start time

**Supersedes the 24-hour Cancellation Window**, and the Cancellation Window consequence of [ADR-0007](0007-same-day-booking-with-fixed-half-hour-notice.md).

A Patient could cancel online only more than 24 hours before the start. Someone who found out that morning that they couldn't come had no way to cancel online. They either didn't show up, or had to reach the practice another way. Meanwhile Same-day Booking made a slot freed late worth more than before, since another Patient can now take it the same day.

- **A Patient may cancel any time before the start**, with the start read on the Argentine clock (UTC−3) whatever zone the server runs in. The old rule read it on the server's clock, so on Vercel it was three hours off. The Professional is unrestricted, as before.
- **The cutoff is the start, not the end of the day.** An Appointment stays Scheduled until its date passes, so "while Scheduled" would let a Patient cancel a 10:00 visit at 15:00. That frees nothing and only muddles the record of who came.
- **The rejection is renamed AppointmentStarted** (it was OutsideCancellationWindow), so its name says what happened. The cancel endpoint's response shape is unchanged.
- **One call to action replaces every deadline**: "¿No podés venir? Cancelá tu turno para que otro paciente pueda usarlo." It appears on the cita page, in the Confirmation email, and as the default Clinic info Cancelación text. The Términos y condiciones ask for cancellation as early as possible.

## Consequences

- **Late cancellations may free slots nobody can book online.** Same-day Booking needs half an hour's notice, so a cancellation less than 30 minutes before the start frees a slot no Patient can take online. We accept that.
- **The stored Clinic info is fixed when it's read, not migrated.** A Cancelación text that still equals the old 24-hour default reads as the new one. Wording the Professional wrote is never touched.
- **The WhatsApp templates live in Meta.** If an approved template mentions 24 hours, it needs an edit and re-approval there. The app no longer enforces that deadline.
