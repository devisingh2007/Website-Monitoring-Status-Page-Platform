export const migration001 = {
  version: "001_initial_schema_defaults",
  description: "Ensure singleton workspace settings defaults exist",
  async up(db) {
    const settingsCollection = db.collection("settings");
    const existing = await settingsCollection.findOne({
      _id: "workspace-settings",
    });

    if (existing) {
      return { modified: 0, note: "workspace-settings already present" };
    }

    const now = new Date();
    await settingsCollection.insertOne({
      _id: "workspace-settings",
      workspaceName: "ArgusSiteSentinel",
      timezone: "Asia/Kolkata",
      defaultInterval: 300,
      defaultTimeout: 10000,
      defaultExpectedStatusCodes: [200],
      failureThreshold: 3,
      responseTimeThresholdMs: 2000,
      retentionDays: 30,
      emailAlertsEnabled: false,
      alertEmail: "",
      notifyOnDown: true,
      notifyOnRecovery: true,
      maintenanceMode: false,
      maintenanceMessage: "",
      createdAt: now,
      updatedAt: now,
    });

    return { modified: 1, note: "Inserted default workspace-settings" };
  },
};
