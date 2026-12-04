import { createHash, randomBytes } from "node:crypto";
import type { AppointmentRepository } from "../appointments/appointment-repository";
import { withLastName } from "../appointments/patient-match";
import { normalizeArgentinePhone } from "../phone/phone";
import type { PatientAccessTokenRepository } from "./patient-access-token-repository";

/**
 * Patient Access Links: how a Patient opens their own Appointments from Ver
 * mis turnos without a Patient record or a login (ADR-0002, 2026-12-03
 * amendment). Modeled on the password-reset token: a high-entropy token stored
 * only as its hash, and the same outward result whether or not anything
 * matched, so nobody can probe which phones belong to Patients. Unlike a reset
 * it is reusable until it expires, because WhatsApp link previews would
 * otherwise use it up.
 */

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** How long a link opens the phone's Appointments after it is issued. */
export const LINK_LIFETIME_MS = DAY_MS;
/** At most one link per phone this often: each one is a paid WhatsApp send. */
const COOLDOWN_MS = 10 * MINUTE_MS;
/** At most this many links per phone in a rolling 24 hours. */
const MAX_LINKS_PER_DAY = 5;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function randomToken(): string {
  return randomBytes(32).toString("base64url");
}

export interface IssuePatientAccessDeps {
  appointments: Pick<AppointmentRepository, "findByPhone">;
  tokens: PatientAccessTokenRepository;
  now?: () => Date;
  /** Injectable token generator; defaults to crypto-random. */
  generateToken?: () => string;
}

/**
 * Issue a Patient Access Link for a phone, as typed, when one of its
 * Appointments carries the typed last name and the phone is within its send
 * limits. Returns the plaintext token, the normalized phone to send it to and
 * the first name to greet, or null. A mismatch and a limit look the same to
 * the caller, which shows the same message either way.
 */
export async function issuePatientAccess(
  phoneInput: string,
  lastName: string,
  deps: IssuePatientAccessDeps,
): Promise<{ token: string; phone: string; firstName: string } | null> {
  const phone = normalizeArgentinePhone(phoneInput);
  if (phone === null) return null;

  // Sorted by date, so the last match is the Patient's most recent booking:
  // its first name greets them in the WhatsApp.
  const matches = withLastName(
    await deps.appointments.findByPhone(phone),
    lastName,
  );
  if (matches.length === 0) return null;
  const firstName = matches[matches.length - 1].patientFirstName;

  const now = (deps.now ?? (() => new Date()))();
  const issued = await deps.tokens.issuedSince(
    phone,
    new Date(now.getTime() - DAY_MS + 1).toISOString(),
  );
  const cooldownStart = now.getTime() - COOLDOWN_MS;
  if (
    issued.length >= MAX_LINKS_PER_DAY ||
    issued.some((at) => new Date(at).getTime() > cooldownStart)
  ) {
    return null;
  }

  const token = (deps.generateToken ?? randomToken)();
  await deps.tokens.save({
    tokenHash: hashToken(token),
    phone,
    issuedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + LINK_LIFETIME_MS).toISOString(),
  });
  return { token, phone, firstName };
}

export interface ResolvePatientAccessDeps {
  tokens: Pick<PatientAccessTokenRepository, "findByHash">;
  now?: () => Date;
}

/** The phone a Patient Access Link opens, or null if unknown or expired. */
export async function resolvePatientAccess(
  token: string,
  deps: ResolvePatientAccessDeps,
): Promise<string | null> {
  const record = await deps.tokens.findByHash(hashToken(token));
  const now = (deps.now ?? (() => new Date()))();
  if (!record || new Date(record.expiresAt).getTime() <= now.getTime()) {
    return null;
  }
  return record.phone;
}
