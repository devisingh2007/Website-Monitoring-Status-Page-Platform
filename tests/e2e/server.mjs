import { spawn } from "node:child_process";
import { randomBytes, scrypt } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

const rootDir = process.cwd();
const standaloneDir = path.join(rootDir, ".next", "standalone");
const standaloneServer = path.join(standaloneDir, "server.js");

if (!fs.existsSync(standaloneServer)) {
  console.error(
    "Missing .next/standalone/server.js. Run `npm run build` before running `npm run test:e2e`.",
  );
  process.exit(1);
}

// Mirror production static assets into standalone directory.
fs.cpSync(path.join(rootDir, "public"), path.join(standaloneDir, "public"), {
  recursive: true,
});
fs.cpSync(
  path.join(rootDir, ".next", "static"),
  path.join(standaloneDir, ".next", "static"),
  { recursive: true },
);

function hashPassword(password) {
  return new Promise((resolve, reject) => {
    const salt = randomBytes(16).toString("hex");
    scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, derived) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(`scrypt$${salt}$${derived.toString("hex")}`);
    });
  });
}

const mongod = await MongoMemoryServer.create(
  process.platform === "win32" && !process.env.CI
    ? { binary: { version: "8.2.6" } }
    : undefined,
);

const uri = mongod.getUri();
await mongoose.connect(uri);

const db = mongoose.connection.db;
const now = new Date();

const adminPasswordHash = await hashPassword("AdminPass123!");
const clientPasswordHash = await hashPassword("ClientPass123!");

const clientId = new mongoose.Types.ObjectId();
const adminId = new mongoose.Types.ObjectId();

await db.collection("users").insertMany([
  {
    _id: adminId,
    name: "E2E Admin",
    email: "admin@argus-e2e.test",
    passwordHash: adminPasswordHash,
    role: "admin",
    isActive: true,
    tokenVersion: 0,
    lastLoginAt: null,
    createdAt: now,
    updatedAt: now,
  },
  {
    _id: clientId,
    name: "E2E Client",
    email: "client@argus-e2e.test",
    passwordHash: clientPasswordHash,
    role: "client",
    isActive: true,
    tokenVersion: 0,
    lastLoginAt: null,
    createdAt: now,
    updatedAt: now,
  },
]);

const e2eProject = await db.collection("projects").insertOne({
  userId: clientId,
  name: "E2E Demo Project",
  description: "Seeded project for automated Playwright verification",
  slug: "e2e-demo-project",
  isActive: true,
  publicStatusEnabled: false,
  publicStatusNoIndex: true,
  createdAt: now,
  updatedAt: now,
});
void e2eProject;

const publicProjectResult = await db.collection("projects").insertOne({
  userId: clientId,
  name: "Public Demo Service",
  description: "Publicly opted-in service status page for E2E verification",
  slug: "public-demo",
  isActive: true,
  publicStatusEnabled: true,
  publicStatusNoIndex: true,
  createdAt: now,
  updatedAt: now,
});

await db.collection("monitors").insertOne({
  projectId: publicProjectResult.insertedId,
  name: "Public Web Gateway",
  url: "https://internal-secret-should-not-leak.example.com/private",
  type: "website",
  interval: 300,
  timeout: 10000,
  expectedStatusCodes: [200],
  status: "operational",
  enabled: true,
  failureCount: 0,
  nextCheckAt: new Date(now.getTime() + 300_000),
  lastCheckedAt: now,
  lastResponseTime: 42,
  lockedUntil: null,
  createdAt: now,
  updatedAt: now,
});

await mongoose.disconnect();

const child = spawn(process.execPath, [standaloneServer], {
  cwd: standaloneDir,
  stdio: "inherit",
  env: {
    ...process.env,
    NODE_ENV: "production",
    PORT: "3100",
    HOSTNAME: "localhost",
    MONGODB_URI: uri,
    AUTH_SECRET:
      process.env.AUTH_SECRET || "e2e-auth-secret-at-least-32-chars-long!",
    CRON_SECRET: process.env.CRON_SECRET || "e2e-cron-secret-16chars",
    ADMIN_SETUP_SECRET: process.env.ADMIN_SETUP_SECRET || "e2e-admin-setup",
    NEXT_PUBLIC_APP_URL: "http://localhost:3100",
  },
});

async function shutdown(code = 0) {
  if (!child.killed) {
    child.kill("SIGTERM");
  }
  await mongod.stop();
  process.exit(code);
}

process.on("SIGINT", () => {
  void shutdown(0);
});
process.on("SIGTERM", () => {
  void shutdown(0);
});

child.on("exit", (code) => {
  void mongod.stop().then(() => process.exit(code ?? 0));
});
