import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { myAppointmentsEnabled } from "@/lib/patient-access/my-appointments-enabled";
import { RequestAccessForm } from "./request-access-form";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Ver mis turnos",
  robots: { index: false },
};

// Reads the flag at request time, not at build.
export const dynamic = "force-dynamic";

/**
 * Ver mis turnos (CONTEXT.md): the Patient asks for a Patient Access Link.
 * Appointments are never listed here, only behind the link sent by WhatsApp.
 */
export default function MisTurnosPage() {
  if (!myAppointmentsEnabled()) {
    notFound();
  }

  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <h1 className={styles.title}>Ver mis turnos</h1>
        <p className={styles.subtitle}>
          Ingresá tu teléfono y tu apellido. Te enviamos por WhatsApp un enlace
          para ver tus próximos turnos y los anteriores.
        </p>
      </header>
      <Card>
        <RequestAccessForm />
      </Card>
    </div>
  );
}
