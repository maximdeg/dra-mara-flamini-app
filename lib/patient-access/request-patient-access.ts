import {
  sendPatientAccessLinkWhatsApp,
  type PatientAccessLinkWhatsAppDeps,
} from "../notifications/whatsapp/patient-access-link";
import {
  issuePatientAccess,
  type IssuePatientAccessDeps,
} from "./patient-access";

export type RequestPatientAccessDeps = IssuePatientAccessDeps &
  PatientAccessLinkWhatsAppDeps;

/**
 * What Ver mis turnos does on submit: issue a Patient Access Link when the
 * phone and last name match, and send it by WhatsApp. Never fails and returns
 * nothing, so the page answers the same whether there was a match, a send
 * limit, or a WhatsApp error.
 */
export async function requestPatientAccess(
  phone: string,
  lastName: string,
  deps: RequestPatientAccessDeps,
): Promise<void> {
  try {
    const issued = await issuePatientAccess(phone, lastName, deps);
    if (issued) {
      await sendPatientAccessLinkWhatsApp(issued.phone, issued.token, deps);
    }
  } catch (error) {
    console.error("Ver mis turnos: could not send a Patient Access Link", error);
  }
}
