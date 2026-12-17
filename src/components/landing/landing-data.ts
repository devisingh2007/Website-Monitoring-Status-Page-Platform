export interface PlatformSpecItem {
  value: string;
  label: string;
  detail: string;
}

export interface FeatureSpecItem {
  title: string;
  detail: string;
}

export interface SecurityControl {
  id: string;
  title: string;
  description: string;
  codeHint: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface SampleMonitorItem {
  id: string;
  name: string;
  type: "website" | "api";
  code: string;
  latencyMs: number;
  uptime24h: string;
  intervalLabel: string;
}

export const PLATFORM_SPECS: PlatformSpecItem[] = [
  {
    value: "5–30 min",
    label: "Check intervals",
    detail: "Scheduled 5, 10, 15, 20, 25, or 30 min runs plus manual checks.",
  },
  {
    value: "1s–30s",
    label: "Request timeouts",
    detail: "Per-monitor timeout budgets and expected HTTP 200–599 codes.",
  },
  {
    value: "24h–90d",
    label: "Analytics windows",
    detail: "Uptime, latency comparisons, and availability history views.",
  },
  {
    value: "7–90 days",
    label: "Log retention",
    detail: "Bounded daily pruning aligned with workspace retention policies.",
  },
];

export const PROBE_FEATURES: FeatureSpecItem[] = [
  {
    title: "Website and API probes",
    detail: "Monitor HTTP(S) endpoints across up to 3 validated redirect hops.",
  },
  {
    title: "Transient retry backoff",
    detail: "Retries network and DNS hiccups once before recording a failure.",
  },
  {
    title: "Multi-range analytics",
    detail:
      "Filter uptime and response-time charts by project, monitor, and range.",
  },
  {
    title: "Check execution logs",
    detail:
      "Inspect status codes, response milliseconds, and error diagnostics.",
  },
];

export const WORKFLOW_FEATURES: FeatureSpecItem[] = [
  {
    title: "3-failure incident trigger",
    detail:
      "Opens investigating incidents automatically and resolves on recovery.",
  },
  {
    title: "Deduplicated email alerts",
    detail: "Non-blocking Resend notifications for down and recovery events.",
  },
  {
    title: "Maintenance suppression",
    detail:
      "Pause alert noise during deployments while updating status banners.",
  },
  {
    title: "Opt-in /status/[slug]",
    detail:
      "Share 24h uptime and 7-day incidents without exposing endpoint URLs.",
  },
];

export const RECENT_CHECK_SAMPLES = [
  {
    name: "Public API Gateway",
    type: "API",
    status: "success" as const,
    summary: "HTTP 200 · 114 ms",
    note: "Expected 200",
  },
  {
    name: "Marketing Website",
    type: "Website",
    status: "success" as const,
    summary: "HTTP 200 · 98 ms",
    note: "0 redirects",
  },
  {
    name: "Auth Token Service",
    type: "API",
    status: "success" as const,
    summary: "HTTP 200 · 131 ms",
    note: "5 min schedule",
  },
  {
    name: "Checkout Webhook",
    type: "API",
    status: "failure" as const,
    summary: "HTTP 503 · Timeout retry",
    note: "Failure 1 of 3",
  },
];

export const SECURITY_CONTROLS: SecurityControl[] = [
  {
    id: "ssrf",
    title: "SSRF Validation & IP Pinning",
    description:
      "Every target URL and redirect hop is checked against private, loopback, link-local, and cloud metadata ranges using ipaddr.js. Connections pin the resolved unicast IP while preserving Host and TLS SNI.",
    codeHint: "validateMonitorTarget() + requestWithPinnedIp()",
  },
  {
    id: "locking",
    title: "Distributed Check Locking",
    description:
      "CronLock leases and atomic per-monitor lockedUntil guards prevent overlapping scheduled cron ticks and manual health checks from duplicating records or incidents.",
    codeHint: "CronLock + Monitor.findOneAndUpdate(lockedUntil)",
  },
  {
    id: "auth",
    title: "Salted scrypt & Signed Sessions",
    description:
      "Passwords use per-user 16-byte salted scrypt hashes. Sessions use HMAC-SHA256 httpOnly SameSite=Lax cookies with 7-day sliding refresh, tokenVersion revocation, and single-use reset tokens.",
    codeHint: "scrypt + Web Crypto HMAC-SHA256 + tokenVersion",
  },
  {
    id: "csrf",
    title: "Origin Checks & Rate Limits",
    description:
      "Mutation routes enforce same-origin headers, apply MongoDB-backed IP and account rate limiting on auth and health checks, and strip target URLs from public status pages.",
    codeHint: "enforceSameOrigin() + AuthRateLimit",
  },
];

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: "endpoints",
    question: "What endpoints and protocols can ArgusSiteSentinel monitor?",
    answer:
      "You can monitor public HTTP and HTTPS websites and API endpoints. Each monitor lets you choose Website or API type, a 5 to 30 minute interval, a 1,000 to 30,000 ms timeout, and custom expected HTTP status codes between 200 and 599.",
  },
  {
    id: "accounts",
    question:
      "What is the difference between Client Registration and Admin Setup?",
    answer:
      "Visitors can register directly as Clients to create projects, manage monitors, view 24h–90d analytics, and track incidents within their own workspace. Administrators oversee all workspace users and projects, global check defaults, retention windows, and maintenance mode—initialized once via Admin Setup on fresh deployments.",
  },
  {
    id: "incidents",
    question: "How does automatic incident detection and recovery work?",
    answer:
      "Monitors retry transient network or DNS failures once before recording a failure. After 3 consecutive failures, the monitor moves to down and opens an investigating incident (unless Maintenance Mode is active). Once a check succeeds again, automated incidents resolve automatically while manual incidents stay open until resolved by an operator.",
  },
  {
    id: "privacy-status",
    question: "Are monitored endpoint URLs visible on public status pages?",
    answer:
      "No. Public status pages at /status/[slug] are disabled by default per project. When enabled, they show only service names, health states, 24-hour uptime percentages, and the last 7 days of incident titles—never private target URLs—and default to noindex.",
  },
];

export const SAMPLE_MONITORS: SampleMonitorItem[] = [
  {
    id: "marketing",
    name: "Marketing Website",
    type: "website",
    code: "HTTP 200",
    latencyMs: 98,
    uptime24h: "100%",
    intervalLabel: "5 min",
  },
  {
    id: "gateway",
    name: "Public API Gateway",
    type: "api",
    code: "HTTP 200",
    latencyMs: 114,
    uptime24h: "99.98%",
    intervalLabel: "5 min",
  },
  {
    id: "auth",
    name: "Auth Token Service",
    type: "api",
    code: "HTTP 200",
    latencyMs: 131,
    uptime24h: "99.95%",
    intervalLabel: "10 min",
  },
];

export type PreviewRange = "24h" | "7d" | "30d";

export interface PreviewRangeDataset {
  uptime: string;
  avgLatency: string;
  checksCount: string;
  bars: Array<{
    label: string;
    latencyMs: number;
    degraded?: boolean;
  }>;
}

export const PREVIEW_DATASETS: Record<PreviewRange, PreviewRangeDataset> = {
  "24h": {
    uptime: "99.98%",
    avgLatency: "114 ms",
    checksCount: "1,152",
    bars: [
      { label: "00:00", latencyMs: 112 },
      { label: "04:00", latencyMs: 108 },
      { label: "08:00", latencyMs: 121 },
      { label: "12:00", latencyMs: 138, degraded: true },
      { label: "16:00", latencyMs: 109 },
      { label: "20:00", latencyMs: 104 },
    ],
  },
  "7d": {
    uptime: "99.94%",
    avgLatency: "119 ms",
    checksCount: "8,064",
    bars: [
      { label: "Mon", latencyMs: 116 },
      { label: "Tue", latencyMs: 112 },
      { label: "Wed", latencyMs: 144, degraded: true },
      { label: "Thu", latencyMs: 115 },
      { label: "Fri", latencyMs: 118 },
      { label: "Sat", latencyMs: 109 },
    ],
  },
  "30d": {
    uptime: "99.91%",
    avgLatency: "122 ms",
    checksCount: "34,560",
    bars: [
      { label: "W1", latencyMs: 118 },
      { label: "W2", latencyMs: 135, degraded: true },
      { label: "W3", latencyMs: 120 },
      { label: "W4", latencyMs: 124 },
      { label: "W5", latencyMs: 116 },
      { label: "Now", latencyMs: 114 },
    ],
  },
};
