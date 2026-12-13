import { migration001 } from "./001_initial_schema_defaults.mjs";
import { migration002 } from "./002_backfill_project_status_fields.mjs";

export const MIGRATIONS = [migration001, migration002];

export async function runMigrations(db, options = {}) {
  const dryRun = Boolean(options.dryRun);
  const collection = db.collection("_migrations");
  await collection.createIndex({ version: 1 }, { unique: true });

  const appliedDocs = await collection
    .find({}, { projection: { version: 1 } })
    .toArray();
  const appliedVersions = new Set(appliedDocs.map((doc) => doc.version));

  const results = [];

  for (const migration of MIGRATIONS) {
    if (appliedVersions.has(migration.version)) {
      results.push({
        version: migration.version,
        status: "already_applied",
      });
      continue;
    }

    if (dryRun) {
      results.push({
        version: migration.version,
        status: "pending_dry_run",
      });
      continue;
    }

    const summary = await migration.up(db);
    await collection.insertOne({
      version: migration.version,
      description: migration.description,
      appliedAt: new Date(),
    });

    results.push({
      version: migration.version,
      status: "applied",
      ...summary,
    });
  }

  return results;
}
