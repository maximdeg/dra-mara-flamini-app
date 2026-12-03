import type {
  PatientAccessToken,
  PatientAccessTokenRepository,
} from "./patient-access-token-repository";

/**
 * In-memory adapter at the Patient Access token seam — the reference fake for
 * tests. Production uses MongoPatientAccessTokenRepository.
 */
export class InMemoryPatientAccessTokenRepository
  implements PatientAccessTokenRepository
{
  private readonly byHash = new Map<string, PatientAccessToken>();

  async save(token: PatientAccessToken): Promise<void> {
    this.byHash.set(token.tokenHash, token);
  }

  async findByHash(tokenHash: string): Promise<PatientAccessToken | null> {
    return this.byHash.get(tokenHash) ?? null;
  }

  async issuedSince(phone: string, since: string): Promise<string[]> {
    return [...this.byHash.values()]
      .filter((t) => t.phone === phone && t.issuedAt >= since)
      .map((t) => t.issuedAt);
  }
}
