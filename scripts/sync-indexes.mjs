import mongoose from "mongoose";
import AuthRateLimit from "../src/models/AuthRateLimit.ts";
import CheckResult from "../src/models/CheckResult.ts";
import CronLock from "../src/models/CronLock.ts";
import Incident from "../src/models/Incident.ts";
import IncidentHistory from "../src/models/IncidentHistory.ts";
import Monitor from "../src/models/Monitor.ts";
import PasswordResetToken from "../src/models/PasswordResetToken.ts";
import Project from "../src/models/Project.ts";
import Settings from "../src/models/Settings.ts";
import User from "../src/models/User.ts";

const mongoUri = process.env.MONGODB_URI;
if (!mongoUri) {
  console.error("Error: MONGODB_URI environment variable is required.");
  process.exit(1);
}

const models = [
  User,
  Project,
  Monitor,
  Incident,
  IncidentHistory,
  CheckResult,
  Settings,
  CronLock,
  AuthRateLimit,
  PasswordResetToken,
];

try {
  await mongoose.connect(mongoUri, {
    bufferCommands: false,
    serverSelectionTimeoutMS: 5000,
    autoIndex: false,
  });

  for (const model of models) {
    const dropped = await model.syncIndexes();
    console.log(
      `[sync-indexes] ${model.modelName}: synced (dropped=${dropped.length})`,
    );
  }
} finally {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
