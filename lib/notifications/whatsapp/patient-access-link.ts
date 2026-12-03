import { siteUrl } from "../../site-url";
import type { WhatsAppMessage, WhatsAppSender } from "./whatsapp-sender";

/**
 * The Patient Access Link template (submitted to Meta 2026-12-03). [es_AR],
 * one body parameter: {{1}} the full link. Like every template, the name,
 * language and parameter count are a contract with what Meta approves.
 */
const PATIENT_ACCESS_LINK_TEMPLATE_NAME = "patient_appointments_link";
const PATIENT_ACCESS_LINK_TEMPLATE_LANGUAGE = "es_AR";

/** Where a Patient Access Link points: the token is the whole credential. */
export function patientAccessUrl(token: string): string {
  return siteUrl(`/mis-turnos/${encodeURIComponent(token)}`);
}

/** The WhatsApp carrying a Patient Access Link to the phone that asked. */
export function patientAccessLinkWhatsApp(
  phone: string,
  token: string,
): WhatsAppMessage {
  return {
    to: phone,
    templateName: PATIENT_ACCESS_LINK_TEMPLATE_NAME,
    language: PATIENT_ACCESS_LINK_TEMPLATE_LANGUAGE,
    params: [patientAccessUrl(token)],
  };
}

export interface PatientAccessLinkWhatsAppDeps {
  sender: WhatsAppSender;
}

/**
 * Send a Patient Access Link. Deliberately skips the WhatsApp-consent check
 * the Notifications make: the Patient asked for this message moments ago, on
 * Ver mis turnos (CONTEXT.md). May throw; the caller sends it best-effort and
 * answers the Patient the same way either way.
 */
export async function sendPatientAccessLinkWhatsApp(
  phone: string,
  token: string,
  deps: PatientAccessLinkWhatsAppDeps,
): Promise<void> {
  await deps.sender.send(patientAccessLinkWhatsApp(phone, token));
}
