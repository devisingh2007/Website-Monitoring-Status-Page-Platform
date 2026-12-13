# ArgusSiteSentinel

A full-stack website and API monitoring, incident management, and uptime analytics platform built on Next.js 16 App Router with React 19, Cache Components + Partial Prerendering (PPR), and MongoDB.

## Overview

ArgusSiteSentinel enables administrators and workspace clients to organize endpoints into projects, execute scheduled or on-demand HTTP(S) health checks, manage automated and manual incidents with timeline updates, and inspect availability and latency trends across configurable ranges.

## Tech Stack

- **Framework:** Next.js `16.4.5` (App Router, `cacheComponents: true`, `partialPrefetching: true`, `output: "standalone"`, React Compiler enabled)
- **UI & Charts:** React `19.3.0`, Tailwind CSS `4`, `lucide-react`, `recharts`
- **Database & Validation:** MongoDB with Mongoose `9.x`, Zod `4.x`
- **Security & Networking:** `ipaddr.js`, `server-only`, Web Crypto HMAC-SHA256 sessions, Node `scrypt` password hashing
- **Testing & Quality:** Vitest (`@vitest/coverage-v8`, Testing Library, `mongodb-memory-server`), Playwright + `@axe-core/playwright`, ESLint (`eslint-config-next`), Prettier

## Requirements

- **Node.js:** `26.x` (pinned at `v26.10.0` in [`.nvmrc`](.nvmrc) and `>=26.10.0 <27` in `package.json` `engines`)
- **Package Manager:** `npm` (single lockfile: `package-lock.json`)
- **Database:** MongoDB instance (Atlas or local replica set/standalone; local tests use `mongodb-memory-server`)

## Getting Started

1. **Install dependencies**

   ```bash
   npm ci
   ```

2. **Configure environment variables**

   Copy [`.env.example`](.env.example) to `.env.local` and supply your environment values:

   ```bash
   cp .env.example .env.local
   ```

3. **Run the development server**

   ```bash
   npm run dev
   ```

   Open `http://localhost:3000`. If no admin user exists yet, visit `/setup-admin` to bootstrap the initial workspace administrator.

## Environment Variables

All server-side variables are validated at startup in [`src/lib/env.ts`](src/lib/env.ts). Never commit `.env*` files.

| Variable                          | Required | Description                                                                     |
| --------------------------------- | -------- | ------------------------------------------------------------------------------- |
| `MONGODB_URI`                     | Yes      | MongoDB connection string                                                       |
| `AUTH_SECRET`                     | Yes      | HMAC signing secret for session cookies (minimum 32 characters)                 |
| `CRON_SECRET`                     | Yes      | Bearer / `x-cron-secret` token authorizing `/api/cron/*` endpoints              |
| `NEXT_PUBLIC_APP_URL`             | Yes      | Canonical public origin URL (used for metadata, sitemap, CSRF checks)           |
| `NEXT_PUBLIC_LOCALE`              | No       | Default UI number/date locale (defaults to `en-IN`)                             |
| `ADMIN_SETUP_SECRET`              | No       | Secret guarding initial admin bootstrap at `/api/auth/setup-admin`              |
| `TRUSTED_PROXY_HOPS`              | No       | Integer `0..10` selecting client IP from the right of `x-forwarded-for`         |
| `APP_ENV`                         | No       | Deployment environment tag (`development`, `staging`, `production`)             |
| `NEXT_PUBLIC_WEB_VITALS_ENDPOINT` | No       | Optional browser Web Vitals endpoint                                            |
| `SENTRY_DSN`                      | No       | Optional Sentry DSN for `onRequestError` & Web Vitals forwarding (PII-scrubbed) |
| `OBSERVABILITY_INGEST_URL`        | No       | Optional OTLP/JSON error & vitals ingestion webhook                             |
| `RESEND_API_KEY`                  | No       | Optional Resend API key for incident alert delivery                             |
| `ANALYZE`                         | No       | Set to `true` via `npm run analyze` to inspect bundle sizes                     |

## Available Scripts

| Script                 | Purpose                                                                |
| ---------------------- | ---------------------------------------------------------------------- |
| `npm run dev`          | Start Next.js development server                                       |
| `npm run build`        | Build production output (`output: "standalone"`)                       |
| `npm run analyze`      | Build with Webpack + `@next/bundle-analyzer` (`ANALYZE=true`)          |
| `npm run start`        | Start Next.js server                                                   |
| `npm run lint`         | Run ESLint (`next/core-web-vitals`, `next/typescript`, Prettier rules) |
| `npm run typecheck`    | Run `next typegen && tsc --noEmit`                                     |
| `npm run test`         | Run Vitest unit & Testing Library component suite                      |
| `npm run test:e2e`     | Run Playwright E2E + Axe accessibility checks against standalone build |
| `npm run check`        | Run `lint`, `typecheck`, and `test` sequentially                       |
| `npm run format`       | Format repository files with Prettier                                  |
| `npm run format:check` | Verify Prettier formatting without modifying files                     |

## Testing

- **Unit & Component Tests (Vitest):** Covers session tokens, `scrypt` passwords, SSRF target validation, tenant IDOR scoping, cron auth, rate limiting, CSRF same-origin enforcement, env validation, incident automation, and key interactive UI components. DB-backed tests run against `mongodb-memory-server`.

  ```bash
  npm run test -- --coverage
  ```

- **End-to-End & Accessibility (Playwright + Axe):** Starts a local `MongoMemoryServer` seeded with test admin and client accounts, serves `.next/standalone/server.js`, and verifies authentication, role isolation, monitor CRUD, manual health checks, HTTP 404 handling, and WCAG accessibility via `@axe-core/playwright`.

  ```bash
  npm run build
  npm run test:e2e
  ```

## Deployment

### Vercel

1. Connect the repository and set all required environment variables in Vercel Project Settings (`MONGODB_URI`, `AUTH_SECRET`, `CRON_SECRET`, `NEXT_PUBLIC_APP_URL`, plus optional telemetry/alert secrets).
2. Configure preview deployments with Vercel Authentication / Deployment Protection. Non-production builds automatically emit `X-Robots-Tag: noindex, nofollow`.

### Standalone / Docker

The included multi-stage [`Dockerfile`](Dockerfile) builds `.next/standalone` and runs as a non-root `nextjs` user:

```bash
docker build -t argus-site-sentinel .
docker run -p 3000:3000 --env-file .env.production argus-site-sentinel
```

Container health checks poll `GET /api/health/db`, which caches connectivity checks briefly, enforces IP rate limits, and returns `{ status }` without internal diagnostics.

### Scheduled Monitoring Cron

Trigger `GET` or `POST /api/cron/monitor-check` every 1–5 minutes with:

```http
Authorization: Bearer <CRON_SECRET>
```

A distributed lock (`CronLock`) prevents overlapping runs across serverless invocations.

## Security Notes

- **SSRF Defense:** Monitor target URLs are validated both at write time (`POST /api/monitors`, `PATCH /api/monitors/[id]`) and prior to outbound probes, blocking loopback, private RFC1918, link-local metadata, non-HTTP(S) schemes, and DNS rebinding.
- **CSRF & Cookies:** Session tokens use `httpOnly`, `sameSite: "lax"`, `secure` (in production) cookies signed via HMAC-SHA256, paired with `Origin`/`Sec-Fetch-Site`/`Referer` and JSON `Content-Type` verification on mutations (`src/lib/security/same-origin.ts`).
- **Session Revocation & Refresh:** Logging out increments `tokenVersion` server-side to invalidate sessions everywhere, and middleware (`src/proxy.ts`) performs sliding cookie refresh past half-life.
- **Headers & Static CSP:** Security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, production `HSTS`, and static `Content-Security-Policy` preserving Partial Prerendering) are configured in `next.config.ts`.
- **Rate Limiting:** Trusted-proxy client IP extraction (`x-vercel-forwarded-for` / `TRUSTED_PROXY_HOPS`) prevents `x-forwarded-for` spoofing on auth and mutation limiters.

## Roadmap

The following planned capabilities are documented separately from currently active functionality:

- Automated check-result retention pruning & database migration CLI tooling
- Workspace maintenance-mode incident/alert suppression
- Email incident notification adapters (`RESEND_API_KEY` / SMTP)
- Self-service password reset (`/forgot-password`, `/reset-password`) & email verification
- Public opt-in status pages (`/status/[slug]`)
- Webhook / Slack / Microsoft Teams notification channels and monitor groups
- Subscription billing and workspace tier management
