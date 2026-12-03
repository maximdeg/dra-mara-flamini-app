import Link from "next/link";
import type { AppointmentView } from "@/lib/appointments/appointment-listing";
import { durationOf, type Appointment } from "@/lib/appointments/appointment";
import {
  APPOINTMENT_PRACTICE_TYPE_LABELS,
  CONSULT_TYPE_LABELS,
  VISIT_TYPE_LABELS,
} from "@/lib/appointments/visit-type";
import { formatDateAR, formatTimeRange } from "@/lib/datetime/format";
import { Card } from "@/components/ui/card";
import styles from "./page.module.css";

function kindLabel(appointment: Appointment): string {
  const sub = appointment.consultType
    ? CONSULT_TYPE_LABELS[appointment.consultType]
    : appointment.practiceType
      ? APPOINTMENT_PRACTICE_TYPE_LABELS[appointment.practiceType]
      : null;
  return `${VISIT_TYPE_LABELS[appointment.visitType]}${sub ? ` · ${sub}` : ""}`;
}

function Row({ appointment }: { appointment: Appointment }) {
  return (
    <>
      <span className={styles.when}>
        {formatDateAR(appointment.date)} ·{" "}
        {formatTimeRange(appointment.time, durationOf(appointment))}
      </span>
      <span className={styles.what}>
        {kindLabel(appointment)} — {appointment.patientFirstName}
      </span>
    </>
  );
}

/**
 * What a Patient Access Link shows (CONTEXT.md): upcoming turnos, each opening
 * its cita page (details and cancelling), then past ones. Cancelled ones were
 * already left out by the read model.
 */
export function MyAppointmentsList({
  upcoming,
  past,
}: {
  upcoming: AppointmentView[];
  past: AppointmentView[];
}) {
  return (
    <>
      <Card className={styles.section}>
        <h2 className={styles.heading}>Próximos turnos</h2>
        {upcoming.length === 0 ? (
          <p className={styles.empty}>No tenés turnos próximos.</p>
        ) : (
          <ul className={styles.list}>
            {upcoming.map(({ appointment }) => (
              <li key={appointment.id}>
                <Link href={`/cita/${appointment.id}`} className={styles.item}>
                  <Row appointment={appointment} />
                  <span className={styles.action}>Ver o cancelar</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className={styles.section}>
        <h2 className={styles.heading}>Turnos anteriores</h2>
        {past.length === 0 ? (
          <p className={styles.empty}>Todavía no tenés turnos anteriores.</p>
        ) : (
          <ul className={styles.list}>
            {past.map(({ appointment }) => (
              <li key={appointment.id} className={styles.item}>
                <Row appointment={appointment} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

/** A link that expired, or never existed: offer to ask for a new one. */
export function ExpiredLink() {
  return (
    <Card className={styles.section}>
      <h2 className={styles.heading}>El enlace venció o no es válido</h2>
      <p className={styles.empty}>
        Los enlaces valen por 24 horas. Pedí uno nuevo y te lo enviamos por
        WhatsApp.
      </p>
      <Link href="/mis-turnos" className={styles.again}>
        Pedir un enlace nuevo
      </Link>
    </Card>
  );
}
