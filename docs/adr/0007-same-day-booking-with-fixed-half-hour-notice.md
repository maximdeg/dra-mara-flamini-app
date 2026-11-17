# Same-day Booking with a fixed half-hour notice, on the Argentine clock

Patients could only book from tomorrow, so a slot freed later today (by a cancellation, say) went unused unless the Professional entered it by hand. The Professional wants Patients to take those slots, but only when she chooses to allow it.

- **Same-day Booking is a switch the Professional owns**, on the Horarios page, off by default. When it is on, the Booking Window opens today. Where it ends doesn't move: still today plus the Booking Window length, so turning it on adds exactly one day.
- **Today's starts need half an hour's notice, fixed in code.** A start is offered only at least 30 minutes after the current Argentine time. We considered making the notice a setting, and offering any start still ahead. A setting is more to build and explain for a value that is unlikely to change. No notice at all would let a Patient book a start minutes away, which the Professional may not see in time. If the Professional ever needs a different notice, the constant becomes a setting.
- **Too late is "slot-taken", not a new rejection.** A start that passed, or came within 30 minutes, while the form was open is refused exactly like a slot someone else just booked. The booking API stays as it is, and the form's existing recovery (reload the times) covers it.
- **Availability reads the Argentine clock.** Vercel functions run in UTC. Availability used to read "today" from the server's local calendar, so after 21:00 in Argentina the window shifted a day. That was harmless while today was never offered, but comparing today's starts with the time of day needs the clinic's clock. The injectable `now` stays as it is. Availability turns it into an Argentine date and time of day.

## Consequences

- **The Cancellation Window and Reminder are unchanged.** _(The Cancellation Window part is superseded by [ADR-0008](0008-patients-cancel-until-the-start-time.md): same-day Appointments can now be cancelled online until they start, and the booking form no longer shows the note.)_ A same-day Appointment is less than 24 hours away, so only the Professional can cancel it. It also gets only the Confirmation, never a Reminder. The booking form tells the Patient both when they pick today.
- **Past dates offer no Time Slots** from Availability any more, even when asked directly.
- **Appointment Status still uses the server's local date**, so it is not yet on the Argentine clock. That is a separate follow-up.
