import { createHash } from "node:crypto";
import { test as setup } from "@playwright/test";
import { createRequire } from "node:module";
import type { MongoClient as MongoClientType } from "mongodb";

// Loaded with plain require: importing "mongodb" through Playwright's test
// loader fails on Node 22 ("context.conditions?.includes is not a function").
const { MongoClient } = createRequire(__filename)("mongodb") as {
  MongoClient: typeof MongoClientType;
};

// Runs before the public specs (see playwright.config.ts). A fixed Patient
// and Patient Access Link in the e2e database, so the Ver mis
// turnos list renders the same on every run: one turno in the far future
// (Próximos), one in the distant past (Anteriores), one Cancelled (left out).
// The phone is a made-up number no real Patient holds. Points at the same
// database playwright.config.ts gives the e2e server.

// The public specs open /mis-turnos/<this token>.
const ACCESS_TOKEN = "e2e-visual-baseline-token";
const PHONE = "+5493410000000";
const LAST_NAME = "Visual Baseline";

const uri = process.env.E2E_MONGODB_URI ?? "mongodb://localhost:27017";

function appointment(id: string, date: string, extra: object = {}) {
  return {
    id,
    patientFirstName: "Paciente",
    patientLastName: LAST_NAME,
    patientPhone: PHONE,
    patientEmail: null,
    visitType: "Consultation",
    consultType: "FollowUp",
    practiceType: null,
    coverage: { kind: "health-insurance", name: "OSDE" },
    deposit: null,
    date,
    time: "10:00",
    durationMinutes: 20,
    status: "scheduled",
    whatsappSent: false,
    whatsappSentAt: null,
    whatsappMessageId: null,
    emailSent: false,
    emailSentAt: null,
    emailMessageId: null,
    createdAt: "2000-01-01T00:00:00.000Z",
    ...extra,
  };
}

setup("seed Ver mis turnos", async () => {
  const client = await new MongoClient(uri).connect();
  try {
    const db = client.db("maraflamini-e2e");
    await db.collection("appointments").deleteMany({ patientPhone: PHONE });
    await db.collection("appointments").insertMany([
      appointment("e2e-visual-upcoming", "2099-01-12"),
      appointment("e2e-visual-past", "2000-01-10", {
        visitType: "Practice",
        consultType: null,
        practiceType: "Biopsy",
      }),
      appointment("e2e-visual-cancelled", "2099-01-14", { status: "cancelled" }),
    ]);
    const tokenHash = createHash("sha256").update(ACCESS_TOKEN).digest("hex");
    const expires = new Date(Date.now() + 60 * 60 * 1000);
    await db.collection("patient_access_tokens").deleteMany({ tokenHash });
    await db.collection("patient_access_tokens").insertOne({
      tokenHash,
      phone: PHONE,
      issuedAt: "2000-01-01T00:00:00.000Z",
      expiresAt: expires.toISOString(),
      expireAt: expires,
    });
  } finally {
    await client.close();
  }
});
