import { afterEach, describe, expect, it, vi } from "vitest";
import {
  patientAccessUrl,
  sendPatientAccessLinkWhatsApp,
} from "./patient-access-link";
import { FakeWhatsAppSender } from "./whatsapp-sender";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("patientAccessUrl", () => {
  it("points at the Ver mis turnos list on the public site", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://clinic.example/");

    expect(patientAccessUrl("abc_-123")).toBe(
      "https://clinic.example/mis-turnos/abc_-123",
    );
  });
});

describe("sendPatientAccessLinkWhatsApp", () => {
  it("sends the link template, greeting the Patient by name, to the phone that asked", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://clinic.example");
    const sender = new FakeWhatsAppSender();

    await sendPatientAccessLinkWhatsApp(
      { phone: "+5493421112233", firstName: "Lucía", token: "tok" },
      { sender },
    );

    expect(sender.sent).toEqual([
      {
        to: "+5493421112233",
        templateName: "patient_appointments_link",
        language: "es_AR",
        params: ["Lucía", "https://clinic.example/mis-turnos/tok"],
      },
    ]);
  });
});
