import { getDb } from "../db/mongo";
import { MongoPatientAccessTokenRepository } from "./mongo-patient-access-token-repository";
import type { PatientAccessTokenRepository } from "./patient-access-token-repository";

let indexes: Promise<void> | undefined;

/**
 * Production wiring at the Patient Access token seam. Tests never call this —
 * they construct an InMemoryPatientAccessTokenRepository directly. Creates the
 * collection's indexes (TTL included) once per process.
 */
export async function getPatientAccessTokenRepository(): Promise<PatientAccessTokenRepository> {
  const repository = new MongoPatientAccessTokenRepository(await getDb());
  indexes ??= repository.ensureIndexes().catch((error) => {
    indexes = undefined; // try again on the next request
    throw error;
  });
  await indexes;
  return repository;
}
