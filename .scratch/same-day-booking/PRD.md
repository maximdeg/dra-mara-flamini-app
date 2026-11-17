# Refactor plan: Same-day booking, switched on by the Professional

Status: ready-for-agent

## Problem Statement

Patients can't book an Appointment for today. The Booking Window always opens tomorrow. When a slot later today is free, for example because of a cancellation, it goes unused unless the Professional enters it by hand as a Manual Appointment. The Professional wants Patients to be able to take those slots themselves, but only when the Professional chooses to allow it.

Three things in the code assume "today" is never bookable:

- The open-dates list for a Visit Kind starts at tomorrow.
- The server-side booking guard rejects any date before tomorrow as outside the window.
- Free Time Slots for a date are never compared with the current time. Past starts on today's date have never been reachable, so the check was never needed.

There is also a time-zone problem that same-day booking makes visible. Availability reads "today" from the server's local clock, and Vercel functions run in UTC. Between 21:00 and midnight in Argentina, the server's date is already tomorrow. While today is never offered, this goes unnoticed. Once today can be booked, and slots are filtered by the time of day, the wrong clock would offer slots that have already passed or hide ones that are still open.

## Solution

- Add a **Same-day Booking** setting on the Horarios page. It is a single on/off switch for every Visit Kind and is **off by default**. While it is off, everything behaves as it does now.
- When it is on, the Booking Window opens **today** instead of tomorrow. Where the window ends does not change: it is still today plus the Booking Window length.
- Today's Time Slots require **half an hour's notice**. A start is offered only if it is at least 30 minutes after the current Argentine time. At 10:05, a 10:30 start is not offered and a 10:40 start is. The 30 minutes are fixed in code and are not a setting.
- Availability reads the date and time of day from the **Argentine clock**, whatever time zone the server runs in.
- The server-side guard applies the same rules. A same-day booking while the setting is off is "outside-window". A time that has passed or is under 30 minutes away is "slot-taken", the same result as a slot that got booked in the meantime. The booking form already handles that result by reloading the times.
- The Cancellation Window and the Reminder rules **stay as they are**. A same-day Appointment is less than 24 hours away, so the Patient cannot cancel it online. It also gets only the Confirmation and no Reminder. When the Patient picks today, the booking form shows a short note that today's Appointments can't be cancelled online and that they should contact the practice instead.

## Commits

1. **Availability reads the Argentine clock (no intended behavior change in Argentina).** Availability's injected `now` currently becomes a date through the server's local calendar. Change both the open-dates list and the booking guard to derive "today" with the existing Argentine-date helper. Add a matching helper that returns the current Argentine time of day, in minutes since midnight, and give it its own unit tests:
   - a normal morning
   - just after 21:00 in Argentina, when the UTC date has already rolled over
   - just after midnight

   Update the existing Availability tests so every injected clock is an explicit instant with a −03:00 offset, not a local-time string, so the suite gives the same result on any machine. Add one test for the bug this fixes: at 22:00 in Argentina (01:00 UTC the next day), the window still opens on the correct day.

2. **Today's Time Slots honor the half-hour notice.** Teach the "free Time Slots on a date" calculation two rules about time:
   - For a date before today on the Argentine calendar, it returns nothing.
   - For today, it drops every start less than 30 minutes after the current Argentine time.

   Put the 30 minutes in a single named constant inside the Availability module. Today is still outside the window, so the booking form sees no change. Only the direct times-for-a-date endpoint now returns fewer starts for today. Unit tests:
   - the 10:05 example (10:30 is dropped, 10:40 is kept)
   - a start exactly 30 minutes ahead is kept
   - every start already passed returns nothing
   - a past date returns nothing
   - a future date is unaffected

3. **Availability accepts a Same-day Booking flag (off when not given).** Add an optional flag to Availability's dependencies:
   - When it is on, the open-dates list starts at offset 0 instead of 1, and the one range-wide booked-interval read starts at today as well.
   - When it is on, the booking guard's lower bound becomes today.
   - The upper bound stays today plus the length.

   Nothing passes the flag yet, so production behavior doesn't change. Unit tests:
   - flag off: today is still excluded
   - flag on: today is included when a start at least 30 minutes ahead remains
   - flag on: today is left out when no such start remains, for example late in the afternoon or when today is fully booked
   - flag on: the last day of the window is unchanged
   - guard: today is "ok" for a valid start
   - guard: today is "slot-taken" for a start under 30 minutes away
   - guard: today is "outside-window" when the flag is off

4. **Persist the Same-day Booking setting.** Store the flag in the same singleton settings document as the Booking Window length. A missing field reads as off, so existing deployments need no migration. Extend the Booking Window settings repository seam, its in-memory adapter and its Mongo adapter so the flag can be read and saved without changing the stored length. Repository tests, modeled on the existing settings repository tests:
   - default off
   - save and read back
   - saving the flag leaves the length untouched, and saving the length leaves the flag untouched

5. **Wire the setting into production Availability.** The Availability composition root reads the flag alongside the other settings, in the same parallel read, and passes it in. From this commit on, turning the flag on in the database makes today bookable end to end. Extend the existing route tests to cover the on and off behavior for:
   - the open-dates endpoint
   - the times-for-a-date endpoint
   - the bookings endpoint, where a too-soon same-day start is rejected the same way as a taken slot

6. **The Professional switches Same-day Booking on Horarios.** Inside the existing Ventana de reservas card, add a checkbox labeled "Permitir turnos para el mismo día", saved by the same button as the window length. The admin server action validates the input and saves it. Turning the setting off never touches existing Appointments: there is no collision check and no cancel prompt, the same as shrinking the window. Component tests, following the Booking Window editor's existing tests:
   - shows the current value
   - submits the changed value
   - updated DOM snapshot

7. **The booking form flags today.** In the date picker, today's option reads "Hoy" before the date. When today is the selected date, the form shows a short note under the time picker saying that Appointments for today can't be cancelled online and that the Patient should contact the practice. The final Spanish wording is agreed with the Professional during the commit. Component tests:
   - the note appears only when today is selected
   - the note is gone after switching to another date

8. **Visual baselines.** Update the admin Horarios baseline so it includes the new checkbox. Add a public booking-form scenario where today is selected. It intercepts the availability and times requests in the browser so the result doesn't depend on the real clock, then captures the "Hoy" option and the note. Mirror it in the mobile suite and assert there is no horizontal overflow.

9. **Docs.** Update CONTEXT.md:
   - Booking Window: opens tomorrow, or today when Same-day Booking is on.
   - Add a new term, **Same-day Booking**, covering the setting and the half-hour notice.
   - Fix the "same-day booking is disallowed" remark under Cancellation Window.
   - Note under Reminder that a same-day Appointment never gets one.

   Add a short ADR on why the half-hour notice is fixed rather than configurable, and why Availability uses the Argentine clock rather than the server's.

## Decision Document

- **Same-day Booking** is a new domain term for an on/off setting owned by the Professional. It is global, not per Visit Kind, and off by default.
- **Notice:** half an hour, fixed, and applied only to today's starts. A start is offered when it is at or after the current Argentine time plus 30 minutes. This is a constant in the Availability module, not a setting.
- **Window bounds:** the switch changes only where the window starts. It ends at today plus the Booking Window length either way, so turning it on adds exactly one day.
- **Clock:** Availability turns its injected `now` into an Argentine date and time of day. The injectable clock stays as it is, so tests keep controlling time through it.
- **Guard result:** a same-day start that has passed or is under 30 minutes away is "slot-taken", not a new status. The booking API contract and the form's existing recovery (reload the times) stay unchanged. Same-day while the setting is off is "outside-window".
- **Times for past dates:** the free-times calculation now returns nothing for any date before today. Earlier it would list slots for past dates if asked directly.
- **Storage:** a new field on the existing Booking Window settings document. A missing field means off, so no migration is needed. The settings seam grows to read and save the flag on its own.
- **Admin UI:** a checkbox inside the existing Ventana de reservas card, saved with the same button. Turning it off has no collision handling, because existing Appointments are never affected.
- **Patient UI:** a "Hoy" label on today's date option, plus a note when today is selected that the Appointment can't be cancelled online.
- **Unchanged rules:** the Cancellation Window stays at more than 24 hours, so same-day Appointments are cancelled only by the Professional. The Reminder still goes out the day before at 08:00, so same-day Appointments get only the Confirmation. Neither the open-Appointments-per-phone cap nor the Deposit changes.
- **Manual Appointments** are not affected. They already skip the Booking Window and never go through the free-times calculation's window rules.

## Testing Decisions

- A good test drives the public interface (the open-dates list, the free times for a date, the booking guard, the API routes, and the rendered editor and form) through an injected clock and in-memory repositories. It asserts on what a Patient or the Professional would see, never on internal offsets or helpers.
- **Unit (Availability):** extend the existing Availability test suite. Every clock is an explicit −03:00 instant. Cover the half-hour edges, the 21:00-and-later UTC rollover, flag on and off, and the unchanged window end. Prior art: the existing booking-window and classification describe blocks, and the Argentine date helper's tests.
- **Repository:** prior art is the existing settings repository tests (the Booking Window length and Visit Durations ones).
- **Route tests:** extend the existing availability route tests, and add the same pattern to the times-for-a-date and bookings routes, toggling the stored flag through the in-memory repository.
- **Component tests:** prior art is the Booking Window editor's and schedule editor's tests, with their DOM snapshots.
- **E2E/visual:** prior art is the public, public-mobile and admin Playwright specs. The same-day form scenario intercepts the availability and times requests in the browser so the baseline never depends on the time of day. The server's clock can't be faked from Playwright.

## Out of Scope

- A notice period the Professional can configure, or a different notice per Visit Kind.
- Changing the Cancellation Window or self-cancellation for same-day Appointments.
- A same-day Reminder, or any new Notification. This includes alerting the Professional when a same-day booking arrives.
- Changes to Manual Appointments.
- Making the times-for-a-date endpoint reject dates outside the Booking Window. Today it answers for any date, and this plan only adds the rules for past dates and the half-hour notice.
- Moving the Appointment Status derivation, and the open-Appointments-per-phone cap that depends on it, to the Argentine clock. They still use the server's local date. See the notes below.

## Further Notes

- Appointment Status still derives "today" from the server's local date. On Vercel, between 21:00 and midnight Argentine time, an Appointment dated today already reads as Completed and stops counting toward the phone cap. Same-day booking makes this slightly more likely to show up, for example on a same-day Appointment booked in the evening. It is a separate small fix worth its own issue.
- If the booking form stays open past a slot's 30-minute cutoff, submitting returns "slot-taken" and the times reload. That is the intended behavior and needs no extra handling.
