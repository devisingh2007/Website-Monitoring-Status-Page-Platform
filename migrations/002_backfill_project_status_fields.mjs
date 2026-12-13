export const migration002 = {
  version: "002_backfill_project_status_fields",
  description:
    "Backfill opt-in public status page defaults on existing projects and alert tracking fields on incidents",
  async up(db) {
    const projectsResult = await db.collection("projects").updateMany(
      {
        $or: [
          { publicStatusEnabled: { $exists: false } },
          { publicStatusNoIndex: { $exists: false } },
        ],
      },
      {
        $set: {
          publicStatusEnabled: false,
          publicStatusNoIndex: true,
        },
      },
    );

    const incidentsResult = await db.collection("incidents").updateMany(
      {
        $or: [
          { downAlertSentAt: { $exists: false } },
          { recoveryAlertSentAt: { $exists: false } },
        ],
      },
      {
        $set: {
          downAlertSentAt: null,
          recoveryAlertSentAt: null,
        },
      },
    );

    return {
      modified:
        (projectsResult.modifiedCount ?? 0) +
        (incidentsResult.modifiedCount ?? 0),
      note: `Updated ${projectsResult.modifiedCount ?? 0} project(s) and ${incidentsResult.modifiedCount ?? 0} incident(s)`,
    };
  },
};
