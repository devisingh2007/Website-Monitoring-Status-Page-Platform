export interface CapabilityItem {
  id: string;
  title: string;
  badge: string;
  description: string;
  highlights: string[];
}

export interface PlatformSpecItem {
  value: string;
  label: string;
  detail: string;
}

export interface WorkflowStep {
  step: string;
  title: string;
  description: string;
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

export const PLATFORM_SPECS: PlatformSpecItem[] = [
  {
    value: "5–30 min",
    label: "Check Intervals",
    detail:
      "Configurable automated probes across 5, 10, 15, 20, 25, or 30 min.",
  },
  {
    value: "1s–30s",
    label: "Request Timeouts",
    detail:
      "Per-monitor timeout budgets with custom expected HTTP 200–599 codes.",
  },
  {
    value: "24h–90d",
    label: "Analytics Windows",
    detail: "Uptime, response-time trends, and availability history reports.",
  },
  {
    value: "7–90 days",
    label: "Log Retention",
    detail: "Bounded daily pruning aligned with workspace retention policies.",
  },
];

export const CAPABILITIES: CapabilityItem[] = [
  {
    id: "probes",
    title: "Website & API Health Probes",
    badge: "HTTP / HTTPS",
    description:
      "Monitor public websites and API endpoints on scheduled intervals or trigger instant on-demand checks from your workspace.",
    highlights: [
      "Custom expected HTTP status codes (200–599)",
      "Transient network retry before marking failure",
      "Up to 3 validated redirect hops per check",
    ],
  },
  {
    id: "incidents",
    title: "Automated Incident Lifecycles",
    badge: "3-Failure Threshold",
    description:
      "Consecutive failures automatically open an investigating incident and resolve when services recover—plus manual incident logging anytime.",
    highlights: [
      "Track investigating, identified, monitoring, and resolved states",
      "Timestamped incident update timelines",
      "Manual incidents stay open until operator resolution",
    ],
  },
  {
    id: "analytics",
    title: "Uptime & Latency Analytics",
    badge: "24h · 7d · 30d · 90d",
    description:
      "Inspect availability percentages, latency comparisons across services, and searchable check execution logs.",
    highlights: [
      "Overview, uptime, response-time, and availability views",
      "Filter reports by project, monitor, or date range",
      "Detailed HTTP status codes and error diagnostics",
    ],
  },
  {
    id: "status-pages",
    title: "Opt-In Public Status Pages",
    badge: "/status/[slug]",
    description:
      "Share clean, read-only service health pages with customers while keeping internal target URLs strictly private.",
    highlights: [
      "Disabled by default per project until explicitly opted in",
      "Shows 24h service uptime and last 7 days of incidents",
      "Configurable noindex search-engine visibility toggle",
    ],
  },
  {
    id: "alerts",
    title: "Email Alerts & Maintenance Mode",
    badge: "Resend Integration",
    description:
      "Dispatch deduplicated down and recovery email notifications without slowing health checks, or silence alerts during planned maintenance.",
    highlights: [
      "Atomic deduplication prevents duplicate down/recovery emails",
      "Workspace maintenance mode suppresses automated incident noise",
      "Custom maintenance notice shown on public status pages",
    ],
  },
  {
    id: "governance",
    title: "Project Scoping & Admin Governance",
    badge: "Role Isolation",
    description:
      "Keep client monitoring workspaces cleanly scoped by project ownership while administrators manage users and platform defaults.",
    highlights: [
      "Dedicated Client Panel and Admin Panel route separation",
      "Global default interval, timeout, threshold, and retention settings",
      "Account activation, password reset, and session revocation",
    ],
  },
];

export const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    step: "01",
    title: "Create your account & project",
    description:
      "Register a client account in seconds and organize your endpoints into projects with unique slugs.",
    detail:
      "Choose whether each project stays private or exposes an opt-in /status/[slug] page.",
  },
  {
    step: "02",
    title: "Configure website or API monitors",
    description:
      "Add public HTTP(S) URLs, pick Website or API type, and tune check intervals, timeouts, and expected HTTP codes.",
    detail:
      "Trigger a manual Check Now run right away or let scheduled cron runs take over.",
  },
  {
    step: "03",
    title: "Track trends & respond to incidents",
    description:
      "Watch live uptime percentages, response latency charts, execution logs, and automated incident timelines.",
    detail:
      "Post status updates from investigating to resolved or enable Maintenance Mode when deploying.",
  },
];

export const SECURITY_CONTROLS: SecurityControl[] = [
  {
    id: "ssrf",
    title: "SSRF Validation & DNS IP Pinning",
    description:
      "Every target URL and redirect hop is resolved and checked against private, loopback, link-local, and cloud metadata ranges using ipaddr.js. Connections pin the verified public unicast IP while preserving Host and TLS SNI.",
    codeHint: "validateMonitorTarget() + requestWithPinnedIp()",
  },
  {
    id: "locking",
    title: "Distributed Check & Cron Locking",
    description:
      "CronLock leases and atomic per-monitor lockedUntil guards prevent overlapping scheduled runs and concurrent manual health checks from duplicating check records or incidents.",
    codeHint: "CronLock + Monitor.findOneAndUpdate(lockedUntil)",
  },
  {
    id: "auth",
    title: "Salted scrypt & Signed Sessions",
    description:
      "Passwords use per-user 16-byte salted scrypt hashes. Sessions rely on HMAC-SHA256 httpOnly SameSite=Lax cookies with 7-day sliding refresh, tokenVersion invalidation, and single-use reset tokens.",
    codeHint: "scrypt + Web Crypto HMAC-SHA256 + tokenVersion",
  },
  {
    id: "csrf",
    title: "Origin Enforcement & Rate Limiting",
    description:
      "State-changing routes verify same-origin headers, enforce MongoDB-backed IP and account rate limits on auth and health endpoints, and strip sensitive monitor URLs from public views.",
    codeHint: "enforceSameOrigin() + AuthRateLimit",
  },
];

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: "endpoints",
    question: "What endpoints and protocols can ArgusSiteSentinel monitor?",
    answer:
      "You can monitor public HTTP and HTTPS websites and API endpoints. Each monitor lets you set Website or API type, a 5 to 30 minute interval, a 1,000 to 30,000 ms timeout, and custom expected HTTP status codes between 200 and 599.",
  },
  {
    id: "accounts",
    question:
      "What is the difference between Client Registration and Admin Setup?",
    answer:
      "Visitors can register directly as Clients to create projects, manage monitors, view 24h–90d analytics, and track incidents within their own workspace. Administrators manage platform-wide settings, users, global retention policies, and maintenance mode—initialized once via Admin Setup on fresh deployments.",
  },
  {
    id: "incidents",
    question: "How does automatic incident detection and recovery work?",
    answer:
      "Monitors retry transient network or DNS failures once before recording a failed check. After 3 consecutive failures, the monitor moves to down and opens an investigating incident (unless Maintenance Mode is active). Once a subsequent check succeeds, automated incidents resolve automatically.",
  },
  {
    id: "privacy-status",
    question: "Are my monitored endpoint URLs visible on public status pages?",
    answer:
      "No. Public status pages at /status/[slug] are disabled by default per project. When enabled, they display only service names, current health states, 24-hour uptime percentages, and the last 7 days of incident titles—never private target URLs—and default to noindex.",
  },
];

export type PreviewRange = "24h" | "7d" | "30d";

export interface PreviewRangeDataset {
  uptime: string;
  avgLatency: string;
  checksCount: string;
  bars: Array<{
    label: string;
    uptime: number;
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
      { label: "00:00", uptime: 100, latencyMs: 112 },
      { label: "04:00", uptime: 100, latencyMs: 108 },
      { label: "08:00", uptime: 100, latencyMs: 121 },
      { label: "12:00", uptime: 99.6, latencyMs: 138, degraded: true },
      { label: "16:00", uptime: 100, latencyMs: 109 },
      { label: "20:00", uptime: 100, latencyMs: 104 },
    ],
  },
  "7d": {
    uptime: "99.94%",
    avgLatency: "119 ms",
    checksCount: "8,064",
    bars: [
      { label: "Mon", uptime: 100, latencyMs: 116 },
      { label: "Tue", uptime: 100, latencyMs: 112 },
      { label: "Wed", uptime: 99.7, latencyMs: 144, degraded: true },
      { label: "Thu", uptime: 100, latencyMs: 115 },
      { label: "Fri", uptime: 100, latencyMs: 118 },
      { label: "Sat", uptime: 100, latencyMs: 109 },
    ],
  },
  "30d": {
    uptime: "99.91%",
    avgLatency: "122 ms",
    checksCount: "34,560",
    bars: [
      { label: "W1", uptime: 100, latencyMs: 118 },
      { label: "W2", uptime: 99.8, latencyMs: 135, degraded: true },
      { label: "W3", uptime: 100, latencyMs: 120 },
      { label: "W4", uptime: 99.9, latencyMs: 124 },
      { label: "W5", uptime: 100, latencyMs: 116 },
      { label: "Now", uptime: 100, latencyMs: 114 },
    ],
  },
};
