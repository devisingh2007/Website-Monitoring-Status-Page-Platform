import "@testing-library/jest-dom/vitest";

// Provide deterministic fallback env vars so module imports never read developer .env files.
process.env.AUTH_SECRET =
  process.env.AUTH_SECRET || "unit-test-auth-secret-with-32plus-chars";
process.env.CRON_SECRET =
  process.env.CRON_SECRET || "unit-test-cron-secret-16chars";
process.env.NEXT_PUBLIC_APP_URL =
  process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
process.env.MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/argus-unit-tests";
