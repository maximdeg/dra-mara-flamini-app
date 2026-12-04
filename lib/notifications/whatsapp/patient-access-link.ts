import { siteUrl } from "../../site-url";
import type { WhatsAppMessage, WhatsAppSender } from "./whatsapp-sender";

/**
 * The Patient Access Link template, approved by Meta 2026-12-04. [es_AR], two
 * body parameters: {{1}} the Patient's first name ("Hola {{1}}"), {{2}} the
 * full link. Like every template, the name, language and parameter count are
 * a contract with what Meta approved: a wrong count is rejected (132000).
 */
const PATIENT_ACCESS_LINK_TEMPLATE_NAME = "patient_appointments_link";
const PATIENT_ACCESS_LINK_TEMPLATE_LANGUAGE = "es_AR";

/** Where a Patient Access Link points: the token is the whole credential. */
export function patientAccessUrl(token: string): string {
  return siteUrl(`/mis-turnos/${encodeURIComponent(token)}`);
}

/** Who gets a Patient Access Link, and the link itself. */
export interface PatientAccessLink {
  /** Normalized (E.164) phone. */
  phone: string;
  /** Greets the Patient: the first name on their latest matching booking. */
  firstName: string;
  token: string;
}

/** The WhatsApp carrying a Patient Access Link to the phone that asked. */
export function patientAccessLinkWhatsApp(
  link: PatientAccessLink,
): WhatsAppMessage {
  return {
    to: link.phone,
    templateName: PATIENT_ACCESS_LINK_TEMPLATE_NAME,
    language: PATIENT_ACCESS_LINK_TEMPLATE_LANGUAGE,
    params: [
      link.firstName, // {{1}} nombre
      patientAccessUrl(link.token), // {{2}} link
    ],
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
  link: PatientAccessLink,
  deps: PatientAccessLinkWhatsAppDeps,
): Promise<void> {
  await deps.sender.send(patientAccessLinkWhatsApp(link));
}
