# Refactor plan: Patients cancel online until the start time, no 24-hour window

Status: ready-for-agent

## Problem Statement

A Patient can cancel online only more than 24 hours before the Appointment starts. After that the cita page hides the cancel button and says "Solo podés cancelar hasta 24 horas antes del turno." This works against what the practice wants:

- A Patient who learns the morning of the visit that they can't come has no way to cancel online. They either don't show up, or have to reach the practice some other way.
- The freed slot is exactly what Same-day Booking can now offer another Patient. A late cancellation is worth more now than before.
- Every same-day Appointment, and every next-morning one booked the day before, can't be self-cancelled at all.

The 24-hour promise is also written into many places, and they all need to change together:

- the cita page's cancel section, its closed-window note, and its error message
- the Confirmation email
- the default Cancelación text in Clinic info (which may already be stored as is in the database)
- two clauses in the Términos y condiciones
- the same-day note on the booking form
- the domain docs

There is also a quiet bug in the current rule. It reads the Appointment's start as a time on the server's local clock. Vercel runs in UTC, so the window is really measured three hours off.

## Solution

- **A Patient may cancel online any time before the Appointment's start**, read on the Argentine clock. Once it has started, the cita page no longer offers the button and the cancel API refuses with a new rejection. The Professional still has no restriction.
- **Every message about cancelling becomes one encouraging call to action** in place of a deadline: "¿No podés venir? Cancelá tu turno para que otro paciente pueda usarlo."
- **The default Clinic info Cancelación text** becomes the new call to action. A stored text that still matches the old default word for word is read as the new default. Text the Professional has customised is left alone.
- **The Términos y condiciones** drop the 24-hour notice and ask Patients to cancel as early as possible. The no-show clauses stay.
- **The same-day note** on the booking form, which existed only because those Appointments couldn't be cancelled online, goes away.

## Commits

1. **The cancellation rule reads the start on the Argentine clock (no rule change yet).** The helper that turns an Appointment's date and time into an instant reads them as Argentine wall-clock time (UTC−3) instead of the server's local time. Add a test that pins the start as an instant: with a UTC clock, an Appointment at 10:00 on a given day starts at 13:00 UTC. Adjust the existing 24-hour tests' clocks to explicit-offset instants so they hold on any machine. Patients see no change other than the window now being measured correctly.

2. **Patients may cancel until the start time.** Replace the 24-hour check with "now is before the start". Remove the 24-hour constant.
   - Rename the rejection from "outside the Cancellation Window" to **AppointmentStarted**, so its name says what it means.
   - Update the cancel API's 422 contract and the cita page's rejection message: "Tu cita ya comenzó y no puede cancelarse."
   - Turn the cita page's closed-window card into a note shown only for an Appointment that has started: "Tu cita ya comenzó, ya no puede cancelarse online."
   - Unit tests:
     - a Patient can cancel one minute before the start, including on the same day
     - a Patient is refused at the start and after it, with AppointmentStarted
     - the Professional can still cancel after the start
     - the existing cases (already cancelled, Completed, not found, notifications decoupled) still hold
   - Component test: the cita cancel section offers the button for an Appointment starting in an hour, and shows the started note otherwise.

3. **The cita page's cancel section uses the new call to action.** Replace "Podés cancelar hasta 24 horas antes del horario programado. Tené en cuenta que otro paciente puede necesitar ese turno." with "¿No podés venir? Cancelá tu turno para que otro paciente pueda usarlo." Keep the section heading and button. Update the component test and its DOM snapshot.

4. **The Confirmation email uses the new call to action.** Replace the email's 24-hour cancel note with the same sentence, next to the "Ver o cancelar tu cita" link, in both the HTML and the plain-text bodies. Update the confirmation email test, which currently asserts "24 horas antes".

5. **Clinic info's default Cancelación text, with the old default replaced.** Change the seeded Cancelación body to the new call to action. When reading stored Clinic info, a body that exactly matches the old default (after trimming) reads as the new default. Any other stored text, an empty text included, is returned unchanged. Keep the old default as a named legacy constant beside the seed. Tests, following the existing Clinic info tests:
   - missing returns the new default
   - the exact old default returns the new default
   - a customised text is kept
   - an empty text stays empty, which is how existing behavior treats a cleared box

6. **Remove the same-day can't-cancel note from the booking form.** Picking today keeps the "Hoy" label but no longer shows the note, because same-day Appointments can now be cancelled online. Update the booking form tests that assert the note. Also fix the pending Same-day Booking visual scenario, which isn't committed yet: it asserts the note before taking its screenshot. It should assert only the "Hoy" option, and its baselines should be generated after this commit.

7. **Rewrite the Términos y condiciones cancellation clauses.**
   - In the Patient-obligations list, replace "Comunicar la cancelación o reprogramación con un mínimo de 24 horas de anticipación" with a duty to cancel as early as possible, from the cita page link or by contacting the practice.
   - In section 6, replace "Cancelación con aviso previo… hasta 24 horas antes" with: cancelling is free at any time before the Appointment, and an early cancellation lets another Patient use the slot.
   - Leave the no-show and confirmed-but-absent clauses as they are.
   - Update the page test and snapshot.

8. **Docs.**
   - In CONTEXT.md, redefine **Cancellation Window** as "until the Appointment's start time, on the Argentine clock", with the Professional still unrestricted. Remove the parenthetical about bookings within 24 hours. Fix the Same-day Booking entry if it mentions cancelling.
   - Add a line to ADR-0007 saying its "Cancellation Window unchanged" consequence is superseded.
   - Add a short ADR-0008: why the window was removed (late cancellations free slots that Same-day Booking can refill), why the cutoff is the start time and not the end of the day, and why the rejection was renamed.

## Decision Document

- **Rule:** a Patient may cancel while the current instant is strictly before the Appointment's start. The start is the Appointment's date and time read as Argentine wall-clock time, whatever zone the server runs in. The Professional may cancel at any time, as now. The existing checks still come first: already Cancelled, Completed (date passed), not found.
- **Rejection:** "OutsideCancellationWindow" is renamed **AppointmentStarted**. The cancel endpoint's 422 `{ rejection }` shape is unchanged; only the value changes. The page and the API ship together, so no alias is kept.
- **Constant:** the 24-hour window constant is removed. There's no new configurable cutoff.
- **Call to action (Spanish, one sentence everywhere Patients read about cancelling):** "¿No podés venir? Cancelá tu turno para que otro paciente pueda usarlo." It is used on the cita page's cancel section, in the Confirmation email, and as the default Clinic info Cancelación text.
- **Started note on the cita page:** "Tu cita ya comenzó, ya no puede cancelarse online." It's shown only for a Scheduled Appointment whose start has passed, on its own day before it becomes Completed.
- **Stored Clinic info:** fixed on read, with nothing written to the database. Only an exact (trimmed) match of the old default is replaced. The Professional's own wording always wins. The next save from Clinic info writes whatever is on screen.
- **Booking form:** the same-day note is removed; the "Hoy" label stays.
- **Términos y condiciones:** both 24-hour mentions are rewritten; the no-show clauses stay.
- **Unaffected:** Cancellation Notices and the Cancellation email (their copy has no deadline), the Professional's cancel flows, the Reminder, Booking, Same-day Booking.

## Testing Decisions

- A good test drives behavior through public interfaces: the cancel operation with an injected clock and in-memory repository, the cancel endpoint's response, the rendered cita section, email, booking form and T&C page. It asserts what a Patient sees or receives, never internal helpers. Clocks are explicit instants with an offset, so tests hold in any zone.
- **Cancellation (unit):** extend the existing cancellation test suite. Prior art: its current window tests (more than 24 hours, within 24 hours, exactly 24 hours, Professional unrestricted).
- **Cita cancel section (component):** extend its existing tests and snapshot. Prior art: "explains why instead of offering the button outside the window".
- **Confirmation email:** extend the existing confirmation email test, which asserts on its copy.
- **Clinic info:** extend the existing Clinic info tests of seeds and the sanitizer.
- **Booking form and T&C page:** update their existing component tests and snapshots.
- **Visual:** no committed Playwright scenario covers the cita page or T&C. The pending same-day booking-form scenario is adjusted as described in commit 6.

## Out of Scope

- The WhatsApp templates approved in Meta. Their text isn't in this repo. If the Confirmation or Reminder template mentions 24 hours, it needs a template edit and Meta re-approval, done in Meta. See the notes below.
- A configurable cancellation cutoff, or any cutoff other than the start time.
- Cancelling through WhatsApp replies, rescheduling, or no-show tracking and sanctions.
- Changing the Professional's cancel flows or the Cancellation Notice and email copy.
- Moving Appointment Status (Scheduled or Completed) to the Argentine clock. It still uses the server's date. This is the follow-up already noted in the Same-day Booking plan.
- Writing a database migration for Clinic info.

## Further Notes

- **Check in Meta before shipping:** read the approved Confirmation and Reminder templates in WhatsApp Manager. If either says "hasta 24 horas antes", submit an edited template with the new call to action. Until it's approved, WhatsApp may promise a deadline the app no longer enforces, which is harmless but inconsistent.
- After commit 2, a Patient can cancel an Appointment minutes before it starts. That is the intent: the slot may still be filled through Same-day Booking, which needs half an hour's notice. A cancellation under 30 minutes before the start frees a slot nobody can book online. That's accepted.
