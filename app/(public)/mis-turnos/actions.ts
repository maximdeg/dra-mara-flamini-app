"use server";

import { getAppointmentRepository } from "@/lib/appointments/get-appointment-repository";
import { getWhatsAppSender } from "@/lib/notifications/whatsapp/get-whatsapp-sender";
import { getPatientAccessTokenRepository } from "@/lib/patient-access/get-patient-access-token-repository";
import { myAppointmentsEnabled } from "@/lib/patient-access/my-appointments-enabled";
import { requestPatientAccess } from "@/lib/patient-access/request-patient-access";
import type { RequestAccessState } from "./types";

/**
 * Ver mis turnos, on submit: send a Patient Access Link by WhatsApp when the
 * phone and last name match. Always answers with the same neutral `ok`, so the
 * response never reveals whether the phone belongs to a Patient.
 */
export async function requestPatientAccessAction(
  _prev: RequestAccessState,
  formData: FormData,
): Promise<RequestAccessState> {
  const phone = String(formData.get("phone") ?? "").trim();
  const lastName = String(formData.get("lastName") ?? "").trim();
  if (!phone || !lastName) {
    return { error: "Ingresá tu teléfono y tu apellido." };
  }
  // The action is reachable on its own, so it honors the flag too.
  if (!myAppointmentsEnabled()) {
    return { ok: true };
  }

  try {
    await requestPatientAccess(phone, lastName, {
      appointments: await getAppointmentRepository(),
      tokens: await getPatientAccessTokenRepository(),
      sender: getWhatsAppSender(),
    });
  } catch (error) {
    // Wiring failures (database, WhatsApp config) get the same answer.
    console.error("Ver mis turnos: request failed", error);
  }
  return { ok: true };
}
