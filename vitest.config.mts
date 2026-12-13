import path from "node:path";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "node",
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/unit/**/*.test.ts", "tests/components/**/*.test.tsx"],
    exclude: ["tests/e2e/**", "node_modules/**", ".next/**"],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary", "html"],
      include: [
        "src/lib/auth/session.ts",
        "src/lib/auth/password.ts",
        "src/lib/auth/scoping.ts",
        "src/lib/auth/rate-limit.ts",
        "src/lib/monitoring/validateUrl.ts",
        "src/lib/monitoring/cron-auth.ts",
        "src/lib/monitoring/incident-manager.ts",
        "src/lib/security/same-origin.ts",
        "src/lib/env.ts",
      ],
      thresholds: {
        lines: 70,
        functions: 75,
        branches: 60,
        statements: 70,
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
      "server-only": path.resolve(
        import.meta.dirname,
        "./tests/mocks/server-only.ts",
      ),
    },
  },
});
