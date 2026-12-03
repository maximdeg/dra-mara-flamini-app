import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAppointmentRepository } from "@/lib/appointments/get-appointment-repository";
import { getPatientAccessTokenRepository } from "@/lib/patient-access/get-patient-access-token-repository";
import { myAppointments } from "@/lib/patient-access/my-appointments";
import { myAppointmentsEnabled } from "@/lib/patient-access/my-appointments-enabled";
import { resolvePatientAccess } from "@/lib/patient-access/patient-access";
import { ExpiredLink, MyAppointmentsList } from "./my-appointments-list";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Mis turnos",
  robots: { index: false, follow: false },
  // The token in this URL is the whole credential: never pass it on.
  referrer: "no-referrer",
};

// Reads a token and Appointments on every request.
export const dynamic = "force-dynamic";

/** The page a Patient Access Link opens: the phone's turnos. */
export default async function MyAppointmentsPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  if (!myAppointmentsEnabled()) {
    notFound();
  }
  const { token } = await params;
  const phone = await resolvePatientAccess(token, {
    tokens: await getPatientAccessTokenRepository(),
  });

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Mis turnos</h1>
      {phone === null ? (
        <ExpiredLink />
      ) : (
        <MyAppointmentsList
          {...await myAppointments(phone, {
            appointments: await getAppointmentRepository(),
          })}
        />
      )}
    </div>
  );
}
