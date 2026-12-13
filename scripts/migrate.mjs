import mongoose from "mongoose";
import { runMigrations } from "../migrations/runner.mjs";

const mongoUri = process.env.MONGODB_URI;
if (!mongoUri) {
  console.error("Error: MONGODB_URI environment variable is required.");
  process.exit(1);
}

const dryRun = process.argv.includes("--dry-run");

try {
  await mongoose.connect(mongoUri, {
    bufferCommands: false,
    serverSelectionTimeoutMS: 5000,
    autoIndex: false,
  });

  const results = await runMigrations(mongoose.connection.db, { dryRun });
  console.log("Migration results:", JSON.stringify(results, null, 2));
} finally {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
