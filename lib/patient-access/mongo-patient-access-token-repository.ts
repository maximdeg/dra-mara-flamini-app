import type { Db } from "mongodb";
import type {
  PatientAccessToken,
  PatientAccessTokenRepository,
} from "./patient-access-token-repository";

const COLLECTION = "patient_access_tokens";

/** The stored shape: the domain record plus a BSON Date for the TTL index. */
type TokenDoc = PatientAccessToken & { expireAt: Date };

/**
 * MongoDB adapter at the Patient Access token seam. Keyed by `tokenHash`.
 * Expired links are deleted by a TTL index on `expireAt`: a link lives 24
 * hours, the same span its send limits look back over, so the collection never
 * holds more than the limits need.
 */
export class MongoPatientAccessTokenRepository
  implements PatientAccessTokenRepository
{
  constructor(private readonly db: Db) {}

  /** Idempotent; the production getter runs it once per process. */
  async ensureIndexes(): Promise<void> {
    const collection = this.db.collection<TokenDoc>(COLLECTION);
    await collection.createIndex({ expireAt: 1 }, { expireAfterSeconds: 0 });
    await collection.createIndex({ tokenHash: 1 }, { unique: true });
    await collection.createIndex({ phone: 1, issuedAt: 1 });
  }

  async save(token: PatientAccessToken): Promise<void> {
    await this.db
      .collection<TokenDoc>(COLLECTION)
      .insertOne({ ...token, expireAt: new Date(token.expiresAt) });
  }

  async findByHash(tokenHash: string): Promise<PatientAccessToken | null> {
    const doc = await this.db
      .collection<TokenDoc>(COLLECTION)
      .findOne({ tokenHash }, { projection: { _id: 0, expireAt: 0 } });
    return doc ?? null;
  }

  async issuedSince(phone: string, since: string): Promise<string[]> {
    const docs = await this.db
      .collection<TokenDoc>(COLLECTION)
      .find(
        { phone, issuedAt: { $gte: since } },
        { projection: { _id: 0, issuedAt: 1 } },
      )
      .toArray();
    return docs.map((d) => d.issuedAt);
  }
}
