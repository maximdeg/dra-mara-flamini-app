/**
 * An issued Patient Access Link (see CONTEXT.md). Only the sha256 hash of the
 * token is stored; the plaintext lives solely in the WhatsApp message, so a
 * leaked row cannot open anyone's Appointments. Reusable until it expires.
 */
export interface PatientAccessToken {
  /** sha256 hex hash of the sent token — the lookup key. */
  tokenHash: string;
  /** The normalized (E.164) phone whose Appointments it opens. */
  phone: string;
  /** ISO instant it was issued; counts toward the phone's send limits. */
  issuedAt: string;
  /** ISO instant after which it no longer opens anything. */
  expiresAt: string;
}

/**
 * The Patient Access token seam. Two adapters satisfy it:
 * MongoPatientAccessTokenRepository in production and
 * InMemoryPatientAccessTokenRepository in tests.
 */
export interface PatientAccessTokenRepository {
  save(token: PatientAccessToken): Promise<void>;
  findByHash(tokenHash: string): Promise<PatientAccessToken | null>;
  /** When each link for a phone was issued, from `since` (ISO) onwards. */
  issuedSince(phone: string, since: string): Promise<string[]>;
}
