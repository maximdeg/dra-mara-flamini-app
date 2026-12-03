# Maraflamini — Appointment Booking

A single-provider dermatology practice. Patients book appointments online with one Professional, who manages availability and appointments from a dashboard. Canonical terms are English; the Spanish term shown in the UI is noted in parentheses.

## Language

### People

**Patient** (UI: _Paciente_):
A person who books an appointment, identified by first name, last name, and phone number entered on the booking form, plus an optional email. There is no separate Patient record and no login — the identification lives on the Appointment itself, and the Patient re-enters it for every booking. They return to the app to cancel, or to see their Appointments through a Patient Access Link. A given phone number may hold at most two **open** Appointments at a time — open meaning Scheduled with a date still in the future. Once it holds two, the Patient cannot book again until one of them ends: either Cancelled, or Completed once its date passes.
_Avoid_: Client, User, Customer

**Professional** (UI: _Profesional_):
The single dermatologist who offers appointments and owns all availability and accepted coverage. There is exactly one per deployment.
_Avoid_: Provider, Proveedor, Doctor, User, Account, Admin
(_"Admin" / "dashboard" is the UI surface the Professional uses — not a separate person or role._)

**Patient search** (UI: _Paciente_, on Turnos):
How the Professional finds a Patient's Appointments on the Turnos list: by any part of the first or last name, ignoring case and accents, or by phone digits. A search covers every date unless the Professional also sets a date range. With no Patient entity (ADR-0002), it matches each Appointment's own identification. Each row shows the Patient's phone and email under the name.
_Avoid_: Patient lookup, Patient record

### The appointment

**Appointment** (UI: _Cita_):
A scheduled meeting between a Patient and the Professional at a specific date and time. The central entity of the domain.
_Avoid_: Booking, Turno, Visit, Reservation
(_"Booking" is the **act** of creating an Appointment, not the Appointment itself._)

**Visit Type** (UI: _Tipo de Visita_):
What an Appointment is for — a Consultation or a Practice. Selecting it determines the required sub-type, which coverage options are offered, and whether a Deposit applies.
_Avoid_: Appointment type, Service

**Consultation** (UI: _Consulta_):
A Visit Type for examination or advice. Requires a Consult Type.

**Practice** (UI: _Práctica_, stored without the accent as `Practica`):
A Visit Type for a procedure. Requires a Practice Type.
_Avoid_: Procedure

**Consult Type** (UI: _Tipo de Consulta_):
The kind of Consultation: First Visit (_Primera vez_) or Follow-up (_Seguimiento_).

**Practice Type** (UI: _Tipo de Práctica_):
The kind of Practice: Cryosurgery (_Criocirugía_), Electrocoagulation (_Electrocoagulación_), or Biopsy (_Biopsia_). On a Manual Appointment the Professional may also enter an **admin-only Practice Type** — Plasma, Peeling, Skin Booster or Toxina Botulínica (the Aesthetic Treatments). These are not Visit Kinds, so they have no Visit Duration or Work Schedule presence and Patients never see them.

**Visit Kind**:
What is actually being booked: a Visit Type together with its required sub-type — Consulta · Primera vez, Consulta · Seguimiento, Práctica · Criocirugía, Práctica · Electrocoagulación, or Práctica · Biopsia. Availability is set and offered per Visit Kind: the booking form offers dates and times only once the kind is complete.
_Avoid_: Appointment type, Service, Slot type

**Visit Duration** (UI: _Duración_):
How long a Visit Kind takes — 10 to 120 minutes in steps of 10, set by the Professional on the Horarios page (20 by default). Copied onto the Appointment when it is booked, so a later change never moves or collides with existing Appointments.
_Avoid_: Slot length, Appointment length (as the setting)

**Aesthetic Treatment** (UI: _Tratamiento_):
A treatment the practice offers that is **not** a Visit Kind — Peeling, Skinbooster, Toxina botulínica, or Plasma rico en plaquetas. It cannot be booked online: no Time Slot or Visit Duration exists for it. The one exception is on the admin side: the Professional may enter any of them as a Manual Appointment, as an admin-only Practice Type. The home page lists these treatments, and the Patient arranges one with the practice over WhatsApp from a link that opens a chat. This is not a Notification, which the system sends itself.
_Avoid_: Service, Practice, Visit Kind (for these treatments)

**Manual Appointment** (UI: _Agendar turno_):
An Appointment the Professional enters by hand from the admin panel instead of the Patient booking it. It may be at any date (past included) and any time, with a duration the Professional picks (10–120 minutes, defaulting to the kind's Visit Duration). It may be for an admin-only Practice Type, and its coverage may be any name typed under _Otro_. It skips the Booking Window, the Work Schedule, the open-Appointments-per-phone cap and the Deposit. It has no email, and its phone is optional: without one, no WhatsApp is ever sent. It still never overlaps a Scheduled Appointment, and once saved online Time Slots step around it like any other. Changing the Work Schedule never collides with it, but adding an Unavailable Day on its date does. With the Patient's WhatsApp consent and a start still ahead, it gets the usual Confirmation and Reminder.
_Avoid_: Manual booking (for the Appointment itself), Walk-in, Override

**Status**:
The lifecycle state of an Appointment: Scheduled, Cancelled, or Completed. A new booking is Scheduled; it becomes **Completed automatically once its date has passed** (never set by hand), or **Cancelled** when the Patient or Professional cancels it. Because the system stores only Appointments — no Patient table — this status is also what gates re-booking for a phone number (see Patient).

### Coverage & payment

**Health Insurance** (UI: _Obra Social_):
A third-party insurer that covers part of an Appointment's cost. The Professional maintains the list of accepted insurers (Self-Pay is separate and not part of this list).
_Avoid_: Coverage, Insurer (as the canonical term), OS

**Self-Pay** (UI: _Particular_ / _Practica Particular_):
The out-of-pocket option a Patient picks when no Health Insurance applies — they pay the full fee themselves. A distinct, **system-defined** concept: its two variants are fixed and cannot be renamed or removed, so deposit and filtering logic can rely on them — though the Professional may edit each one's price. One variant per Visit Type: _Particular_ for a Consultation, _Practica Particular_ for a Practice. Offered in the same picker as Health Insurance, but not part of the Professional-editable insurer list.
_Avoid_: Private, Out-of-pocket

**Coverage Instructions** (UI: _Indicaciones para el paciente_):
Patient-facing requirements the Professional writes for each coverage — every Health Insurance and each Self-Pay variant (e.g. "Traer carnet y orden autorizada"). A single line of at most 300 characters. Copied onto the Appointment when it is booked, so the Confirmation and the cita page show what applied then; later edits do not reach existing Appointments. Distinct from a Health Insurance's **Notas**, which are internal to the Professional and never shown to Patients.
_Avoid_: Notes (for the Patient-facing text), Requirements

**Deposit** (UI: _Seña_):
An upfront payment a Patient commits to for **Self-Pay** Appointments only: every Self-Pay Practice, and a Self-Pay Consultation when it is a First Visit (never for Follow-ups, and never when a Health Insurance covers the visit). For a Self-Pay Practice the Deposit is the option's full price; for a Self-Pay First-Visit Consultation it is a separate, smaller amount the Professional sets. The platform captures only the Patient's **acknowledgment**; the actual transfer happens off-platform.
_Avoid_: Down payment, Booking fee

### Scheduling & availability

**Work Schedule** (UI: _Horarios_):
The Professional's recurring weekly availability — which weekdays are worked, the time ranges within each working day, and which Visit Kinds each range accepts (every kind unless the Professional narrows it). Reducing availability — un-marking a working weekday, removing a time range, narrowing the kinds a range accepts, or adding an Unavailable Day — that collides with existing Scheduled Appointments requires the Professional to cancel those Appointments first; each cancellation sends a Cancellation Notice.
_Avoid_: Hours, Calendar

**Time Slot**:
A bookable start time for a Visit Kind on a given day. Starts run back to back, one Visit Duration apart from the start of a Work Schedule range that accepts the kind (13:40, 14:00, … for 20 minutes). The whole Appointment must fit inside that single range. Starts never overlap a Scheduled Appointment — of any kind, since there is one Professional and one agenda. When one is in the way, the next start is where it ends.
_Avoid_: Slot time, Appointment slot

**Booking Window**:
The range of dates open for booking a given Visit Kind: from **tomorrow** — or **today** when Same-day Booking is on — up to the Booking Window length ahead (counted from today either way). Weekends, holidays, Unavailable Days, and days with no remaining Time Slots for that kind are excluded from it. "Today" is always the Argentine calendar date, whatever zone the server runs in.
_Avoid_: Booking range, Availability window

**Same-day Booking** (UI: _Permitir turnos para el mismo día_):
The Professional's on/off switch, on the Horarios page, for whether the Booking Window opens today instead of tomorrow. One setting for every Visit Kind, off by default. Today's Time Slots need **half an hour's notice**: a start is offered only at least 30 minutes after the current Argentine time (at 10:05, 10:40 is offered and 10:30 is not). The 30 minutes are fixed, not a setting. A start that has passed or is too close when the Patient submits is refused as taken. Turning it off only limits new bookings; Appointments already booked for today stay Scheduled.
_Avoid_: Same-day appointments, Walk-in, Urgent booking

**Booking Window length** (UI: _Ventana de reservas_):
How many days ahead the Booking Window runs — one setting for every Visit Kind, picked by the Professional on the Horarios page: 14 days (_2 semanas_), or 30 to 180 days in steps of 15 (_1 mes_ … _6 meses_); 30 by default. A "month" here is a fixed 30 days, not a calendar month. Changing it only limits new bookings: Appointments already booked beyond a shorter window stay Scheduled.
_Avoid_: Booking horizon, Max booking date

**Unavailable Day** (UI: _Día no laborable_):
A specific calendar date the Professional has blocked, making it non-bookable even though it falls on a working weekday.
_Avoid_: Day off, Holiday, Blocked day
(_Weekends and fixed annual holidays — New Year, Christmas — are non-bookable separately; an Unavailable Day is a one-off the Professional sets._)

**Cancellation Window**:
The period in which a Patient may cancel an Appointment themselves: any time before its start, on the Argentine clock — same-day Appointments included. Once it has started, only the Professional can cancel it; she may cancel at any time. Wherever Patients read about cancelling, they see one call to action rather than a deadline: _¿No podés venir? Cancelá tu turno para que otro paciente pueda usarlo._ (see ADR-0008).
_Avoid_: Cancellation policy, Grace period

### Seeing one's own Appointments

**Ver mis turnos**:
The public page where a Patient asks to see their Appointments. They type their phone and last name, and the page always answers the same way: _Si los datos coinciden con un turno, te enviamos un WhatsApp con el enlace._ It never lists Appointments itself. When the phone holds an Appointment whose last name matches loosely (ignoring case, accents and spaces), the system sends a Patient Access Link, at most once per 10 minutes and five times a day per phone (see ADR-0002).
_Avoid_: My account, Patient portal, Login

**Patient Access Link**:
The WhatsApp link that opens a phone's Appointments. It lasts 24 hours and can be reopened until then. It lists **Próximos turnos** (Scheduled, start still ahead, each linking to its cita page where the Patient can cancel) and **Turnos anteriores** (Completed). Cancelled Appointments are left out. It covers every Appointment on the phone, whoever's name is on it, since the phone is the identity key. It is sent even when the Patient declined WhatsApp at booking, because they just asked for it. It is not a Notification: the Patient requests it, it is not about one Appointment.
_Avoid_: Magic link, Login link, Token (in UI copy)

### Notifications

**Notification**:
A WhatsApp message the system sends to the Patient about their Appointment. Three kinds: a Confirmation, a Reminder, and a Cancellation Notice.
_Avoid_: Message, Alert, SMS

**Confirmation** (UI: _Confirmación_):
The WhatsApp message sent to the Patient immediately after an Appointment is booked, confirming its date, time, and details.
_Avoid_: Confirmation email, Receipt

**Reminder** (UI: _Recordatorio_):
The WhatsApp message sent to the Patient the day before a Scheduled Appointment, at 08:00 Argentina time, repeating its date, time, details, and Coverage Instructions. Sent once per Appointment, and only to Patients who accepted WhatsApp. An Appointment booked after that morning's run for the next day, or booked for today under Same-day Booking, gets only its Confirmation.
_Avoid_: Reminder email, Follow-up

**Cancellation Notice**:
The WhatsApp message sent to the Patient when an Appointment becomes Cancelled — regardless of whether the Patient or the Professional cancelled it.
_Avoid_: Cancellation email
