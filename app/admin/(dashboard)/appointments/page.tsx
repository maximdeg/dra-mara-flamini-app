import Link from "next/link";
import { listAppointments } from "@/lib/appointments/appointment-listing";
import { getAppointmentRepository } from "@/lib/appointments/get-appointment-repository";
import {
  DERIVED_STATUSES,
  filterFromSearchParams,
  SHOW_ALL_QUERY,
  type SearchParams,
} from "@/lib/appointments/appointment-filter-params";
import { STATUS_LABELS } from "@/lib/appointments/status";
import { todayInArgentina } from "@/lib/datetime/argentina";
import { VISIT_TYPES, VISIT_TYPE_LABELS } from "@/lib/appointments/visit-type";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { AppointmentsTable } from "./appointments-table";
import styles from "./page.module.css";

// Reads Appointments from the database on every request.
export const dynamic = "force-dynamic";

export default async function AdminAppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  // A fresh visit opens on today's Appointments, on the Argentine calendar.
  const filter = filterFromSearchParams(params, todayInArgentina(new Date()));
  const views = await listAppointments(filter, {
    repository: await getAppointmentRepository(),
  });

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Turnos</h1>

      <Card className={styles.filterCard}>
        {/* Its own form, so a search never inherits the date range the
            filter form pre-fills (today on a fresh visit): with no dates it
            searches every date, keeping the chosen Estado and Tipo. */}
        <form method="get" className={styles.search} role="search">
          <Field label="Paciente" className={styles.searchField}>
            <input
              type="search"
              name="patient"
              defaultValue={filter.patient ?? ""}
              placeholder="Nombre, apellido o teléfono"
            />
          </Field>
          <input type="hidden" name="status" value={filter.status ?? ""} />
          <input type="hidden" name="visitType" value={filter.visitType ?? ""} />
          <Button type="submit">Buscar</Button>
        </form>

        <form method="get" className={styles.filters}>
          {filter.patient && (
            <input type="hidden" name="patient" value={filter.patient} />
          )}
          <Field label="Estado">
            <select name="status" defaultValue={filter.status ?? ""}>
              <option value="">Todos</option>
              {DERIVED_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Tipo de visita">
            <select name="visitType" defaultValue={filter.visitType ?? ""}>
              <option value="">Todos</option>
              {VISIT_TYPES.map((vt) => (
                <option key={vt} value={vt}>
                  {VISIT_TYPE_LABELS[vt]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Desde">
            <input type="date" name="from" defaultValue={filter.from ?? ""} />
          </Field>
          <Field label="Hasta">
            <input type="date" name="to" defaultValue={filter.to ?? ""} />
          </Field>
          <div className={styles.actions}>
            <Button type="submit">Filtrar</Button>
            {/* The bare URL is a fresh visit, which opens on today. */}
            <Button as={Link} href="/admin/appointments" variant="secondary">
              Hoy
            </Button>
            <Button
              as={Link}
              href={`/admin/appointments?${SHOW_ALL_QUERY}`}
              variant="secondary"
            >
              Ver todos
            </Button>
          </div>
        </form>
      </Card>

      {views.length === 0 ? (
        <Card>
          <p className={styles.empty}>No hay turnos para este filtro.</p>
        </Card>
      ) : (
        <Card className={styles.tableCard}>
          <AppointmentsTable views={views} />
        </Card>
      )}
    </div>
  );
}
