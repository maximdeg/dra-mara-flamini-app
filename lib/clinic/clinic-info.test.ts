import { describe, expect, it } from "vitest";
import {
  SEEDED_CLINIC_INFO,
  sanitizeClinicInfo,
  withCurrentCancellationCopy,
} from "./clinic-info";

describe("sanitizeClinicInfo", () => {
  it("falls back to the seed for anything missing", () => {
    expect(sanitizeClinicInfo({})).toEqual({
      arrival: { title: SEEDED_CLINIC_INFO.arrival.title, body: "" },
      documentation: {
        title: SEEDED_CLINIC_INFO.documentation.title,
        items: SEEDED_CLINIC_INFO.documentation.items,
      },
      cancellation: { title: SEEDED_CLINIC_INFO.cancellation.title, body: "" },
      contact: {
        title: SEEDED_CLINIC_INFO.contact.title,
        intro: "",
        contacts: SEEDED_CLINIC_INFO.contact.contacts,
      },
      senaTransfer: {
        title: SEEDED_CLINIC_INFO.senaTransfer.title,
        intro: "",
        alias: "",
        cbu: "",
      },
    });
  });

  it("trims strings and keeps an edited title", () => {
    const result = sanitizeClinicInfo({
      senaTransfer: { title: "  Datos de transferencia  ", alias: " mara ", cbu: " 123 " },
    });
    expect(result.senaTransfer.title).toBe("Datos de transferencia");
    expect(result.senaTransfer.alias).toBe("mara");
    expect(result.senaTransfer.cbu).toBe("123");
  });

  it("restores a blanked title from the seed", () => {
    const result = sanitizeClinicInfo({ cancellation: { title: "   ", body: "x" } });
    expect(result.cancellation.title).toBe(SEEDED_CLINIC_INFO.cancellation.title);
  });

  it("drops blank documentation items and empty contact rows", () => {
    const result = sanitizeClinicInfo({
      documentation: { title: "Traé", items: ["DNI", "   ", ""] },
      contact: {
        title: "Contacto",
        intro: "Hola",
        contacts: [
          { name: "Clínica", phone: "341" },
          { name: "  ", phone: "  " },
        ],
      },
    });
    expect(result.documentation.items).toEqual(["DNI"]);
    expect(result.contact.contacts).toEqual([{ name: "Clínica", phone: "341" }]);
  });
});

describe("Cancelación copy without the 24-hour deadline", () => {
  const OLD_DEFAULT =
    "Si necesitás cancelar, hacelo con al menos 24 horas de anticipación. Tené en cuenta que otro paciente puede necesitar ese turno y el tiempo del profesional.";
  const CTA =
    "¿No podés venir? Cancelá tu turno para que otro paciente pueda usarlo.";
  const stored = (body: string) => ({
    ...SEEDED_CLINIC_INFO,
    cancellation: { title: "Cancelación", body },
  });

  it("seeds the cancellation call to action", () => {
    expect(SEEDED_CLINIC_INFO.cancellation.body).toBe(CTA);
  });

  it("reads a stored text still equal to the old default as the new one", () => {
    expect(
      withCurrentCancellationCopy(stored(`  ${OLD_DEFAULT} `)).cancellation.body,
    ).toBe(CTA);
  });

  it("keeps a text the Professional wrote", () => {
    const own = "Avisanos por WhatsApp si no podés venir.";
    expect(withCurrentCancellationCopy(stored(own)).cancellation.body).toBe(own);
  });

  it("keeps a cleared text empty", () => {
    expect(withCurrentCancellationCopy(stored("")).cancellation.body).toBe("");
  });

  it("leaves the rest of the clinic info untouched", () => {
    const info = stored(OLD_DEFAULT);
    const result = withCurrentCancellationCopy(info);
    expect({ ...result, cancellation: info.cancellation }).toEqual(info);
    expect(result.cancellation.title).toBe("Cancelación");
  });
});
