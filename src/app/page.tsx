import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CheckCircle2,
  KeyRound,
  Lock,
  Server,
  ShieldCheck,
} from "lucide-react";
import LandingFaq from "@/components/landing/LandingFaq";
import LandingHeader from "@/components/landing/LandingHeader";
import LandingPreview from "@/components/landing/LandingPreview";
import {
  FAQ_ITEMS,
  PLATFORM_SPECS,
  PROBE_FEATURES,
  RECENT_CHECK_SAMPLES,
  SECURITY_CONTROLS,
  WORKFLOW_FEATURES,
} from "@/components/landing/landing-data";
import { getCurrentUser } from "@/lib/auth/guards";

export const ensureStatic = "shell";

export const metadata: Metadata = {
  title: "Website & API Uptime Monitoring Platform",
  description:
    "Monitor HTTP(S) websites and APIs, automate incident timelines and alerts, inspect 24h–90d latency analytics, and publish opt-in public status pages with ArgusSiteSentinel.",
  alternates: {
    canonical: "/",
  },
};

async function RedirectIfAuthenticated() {
  const user = await getCurrentUser();

  if (user) {
    redirect(user.role === "admin" ? "/admin" : "/dashboard");
  }

  return null;
}

const SECURITY_ICONS: Record<string, React.ElementType> = {
  ssrf: ShieldCheck,
  locking: Server,
  auth: KeyRound,
  csrf: Lock,
};

export default function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-[#f6f9fc] text-[#091326]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:rounded-lg focus:bg-[#1649d8] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      <Suspense fallback={null}>
        <RedirectIfAuthenticated />
      </Suspense>

      <LandingHeader />

      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        {/* Split Asymmetric Hero + Full-Width Workspace Console */}
        <section className="border-b border-[#dce5f0] bg-white">
          <div className="mx-auto max-w-7xl space-y-10 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
            <div className="grid grid-cols-1 items-end gap-8 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-7">
                <h1 className="landing-hero-title font-bold text-[#091326]">
                  Monitor every endpoint. Catch outages before users notice.
                </h1>
              </div>

              <div className="space-y-5 lg:col-span-5">
                <p className="landing-prose text-base leading-7 text-slate-600">
                  Project-scoped HTTP(S) checks, automated incident timelines,
                  24h–90d latency analytics, and opt-in public status pages
                  backed by SSRF-hardened probes.
                </p>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Link
                    href="/register"
                    className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#1649d8] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#1e3a8a]"
                  >
                    Create Client Account
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#c3d1e4] bg-white px-5 py-2.5 text-sm font-semibold text-[#091326] transition hover:bg-[#f1f6fc]"
                  >
                    Sign In to Workspace
                  </Link>
                </div>
              </div>
            </div>

            <LandingPreview />

            {/* Hairline Platform Specs Strip */}
            <div className="grid grid-cols-1 gap-6 border-t border-[#dce5f0] pt-8 sm:grid-cols-2 lg:grid-cols-4">
              {PLATFORM_SPECS.map((spec) => (
                <div key={spec.label} className="space-y-1">
                  <p className="text-2xl font-bold tracking-tight text-[#1649d8]">
                    {spec.value}
                  </p>
                  <p className="text-sm font-semibold text-[#091326]">
                    {spec.label}
                  </p>
                  <p className="text-xs leading-5 text-slate-600">
                    {spec.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Feature Split A: Checks & Latency Analytics */}
        <section
          id="features"
          aria-labelledby="features-heading"
          className="landing-reveal mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
        >
          <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-6">
              <div className="space-y-3">
                <h2
                  id="features-heading"
                  className="landing-section-title font-bold text-[#091326]"
                >
                  Configure checks once. Inspect every millisecond.
                </h2>
                <p className="landing-prose text-sm leading-6 text-slate-600 sm:text-base">
                  Monitor public websites and APIs on scheduled 5–30 minute
                  intervals or trigger instant manual checks. Compare uptime and
                  response latency across 24h, 7d, 30d, and 90d windows.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-6 border-t border-[#dce5f0] pt-6 sm:grid-cols-2">
                {PROBE_FEATURES.map((item) => (
                  <div key={item.title} className="space-y-1">
                    <h3 className="text-sm font-semibold text-[#091326]">
                      {item.title}
                    </h3>
                    <p className="text-xs leading-5 text-slate-600">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#dce5f0] bg-white p-6 shadow-xs lg:col-span-6">
              <div className="flex items-center justify-between gap-2 pb-4">
                <h3 className="text-sm font-semibold text-[#091326]">
                  Recent Check Executions
                </h3>
                <span className="text-xs font-medium text-[#0e7490]">
                  Expected HTTP 200–599
                </span>
              </div>

              <div className="divide-y divide-[#e8eef6] border-t border-[#dce5f0]">
                {RECENT_CHECK_SAMPLES.map((row) => (
                  <div
                    key={row.name}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#091326]">
                        {row.name}
                      </p>
                      <p className="text-xs text-slate-600">
                        {row.type} · {row.note}
                      </p>
                    </div>
                    <span
                      className={`font-mono text-xs font-semibold ${
                        row.status === "success"
                          ? "text-[#065f46]"
                          : "text-[#b91c1c]"
                      }`}
                    >
                      {row.summary}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Feature Split B: Incidents, Status Pages & Workspace Roles */}
        <section
          id="how-it-works"
          aria-labelledby="workflow-heading"
          className="landing-reveal border-y border-[#dce5f0] bg-white"
        >
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12">
              <div className="order-2 rounded-xl border border-[#dce5f0] bg-[#f6f9fc] p-6 lg:order-1 lg:col-span-6">
                <div className="flex items-center justify-between gap-3 pb-4">
                  <p className="text-sm font-semibold text-[#091326]">
                    Public Status (/status/acme-cloud)
                  </p>
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-[#a7f3d0] bg-[#ecfdf5] px-2.5 py-1 text-xs font-semibold text-[#065f46]">
                    <CheckCircle2 size={14} aria-hidden="true" />
                    Operational
                  </span>
                </div>

                <div className="space-y-3 rounded-lg border border-[#dce5f0] bg-white p-4">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#b91c1c]">
                        Investigating
                      </span>
                      <span className="text-slate-600">14:05 UTC</span>
                    </div>
                    <p className="text-xs text-slate-600">
                      Opened automatically after 3 consecutive probe failures.
                    </p>
                  </div>

                  <div className="space-y-1 border-t border-[#e8eef6] pt-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#065f46]">
                        Resolved
                      </span>
                      <span className="text-slate-600">14:22 UTC</span>
                    </div>
                    <p className="text-xs text-slate-600">
                      Service recovered; deduplicated Resend recovery email
                      sent.
                    </p>
                  </div>
                </div>

                <p className="mt-4 text-xs leading-5 text-slate-600">
                  Private monitor target URLs remain hidden on opt-in public
                  status pages, with search engine noindex enabled by default.
                </p>
              </div>

              <div className="order-1 space-y-6 lg:order-2 lg:col-span-6">
                <div className="space-y-3">
                  <h2
                    id="workflow-heading"
                    className="landing-section-title font-bold text-[#091326]"
                  >
                    Automate incident timelines and share public status.
                  </h2>
                  <p className="landing-prose text-sm leading-6 text-slate-600 sm:text-base">
                    Track incidents from investigating through identified,
                    monitoring, and resolved. Client workspaces stay strictly
                    isolated while administrators govern global check defaults,
                    retention, and maintenance windows.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-6 border-t border-[#dce5f0] pt-6 sm:grid-cols-2">
                  {WORKFLOW_FEATURES.map((item) => (
                    <div key={item.title} className="space-y-1">
                      <h3 className="text-sm font-semibold text-[#091326]">
                        {item.title}
                      </h3>
                      <p className="text-xs leading-5 text-slate-600">
                        {item.detail}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Inline Workspace Roles Comparison */}
                <div className="grid grid-cols-1 gap-4 border-t border-[#dce5f0] pt-6 sm:grid-cols-2 sm:gap-6">
                  <div>
                    <h3 className="text-sm font-semibold text-[#091326]">
                      Client workspace
                    </h3>
                    <p className="mt-1 text-xs leading-5 text-slate-600">
                      Register at /register to organize projects, run checks,
                      inspect 24h–90d analytics, and publish status pages.
                    </p>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#091326]">
                      Admin governance
                    </h3>
                    <p className="mt-1 text-xs leading-5 text-slate-600">
                      Dedicated /admin controls for workspace users, global
                      check defaults, Resend alerts, retention, and maintenance
                      mode.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Security & Engineering Matrix */}
        <section
          id="security"
          aria-labelledby="security-heading"
          className="landing-reveal mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
        >
          <div className="grid grid-cols-1 gap-10 rounded-2xl border border-[#1e355c] bg-linear-to-br from-[#091428] via-[#0c1a33] to-[#0f2447] p-8 text-slate-100 shadow-lg sm:p-10 lg:grid-cols-12 lg:gap-12">
            <div className="space-y-3 lg:col-span-4">
              <h2
                id="security-heading"
                className="landing-section-title font-bold text-white"
              >
                Engineered for safe probing and isolated tenant access
              </h2>
              <p className="text-sm leading-6 text-slate-300">
                Probing user-configured URLs introduces real network and
                concurrency risks. Every monitor target, cron lock, and session
                cookie passes strict server validation.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-8">
              {SECURITY_CONTROLS.map((control) => {
                const Icon = SECURITY_ICONS[control.id] ?? ShieldCheck;
                return (
                  <div
                    key={control.id}
                    className="space-y-2.5 border-t border-[#1e355c] pt-4"
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon
                        size={18}
                        className="shrink-0 text-[#38bdf8]"
                        aria-hidden="true"
                      />
                      <h3 className="text-sm font-semibold text-white">
                        {control.title}
                      </h3>
                    </div>
                    <p className="text-xs leading-5 text-slate-300">
                      {control.description}
                    </p>
                    <p className="font-mono text-[11px] text-[#7dd3fc]">
                      {control.codeHint}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Searchable FAQ */}
        <section
          id="faq"
          aria-labelledby="faq-heading"
          className="border-t border-[#dce5f0] bg-white py-16"
        >
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <h2
              id="faq-heading"
              className="landing-section-title mb-8 font-bold text-[#091326]"
            >
              Questions before creating your account
            </h2>

            <LandingFaq items={FAQ_ITEMS} />
          </div>
        </section>

        {/* Closing Conversion Band */}
        <section className="border-t border-[#dce5f0] bg-[#eef4ff]">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-12 sm:px-6 lg:flex-row lg:items-center lg:px-8">
            <div className="space-y-2">
              <h2 className="landing-section-title font-bold text-[#091326]">
                Ready to monitor your websites and APIs?
              </h2>
              <p className="landing-prose text-sm leading-6 text-slate-700 sm:text-base">
                Create a client account to organize your first project and
                monitor, or sign in to resume managing your active endpoints.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/register"
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#1649d8] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#1e3a8a]"
              >
                Create Client Account
              </Link>
              <Link
                href="/login"
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#c3d1e4] bg-white px-5 py-2.5 text-sm font-semibold text-[#091326] transition hover:bg-[#f6f9fc]"
              >
                Sign In
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#dce5f0] bg-[#f6f9fc] px-4 py-10 text-xs text-slate-600 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 sm:flex-row">
          <div className="max-w-xs space-y-2">
            <p className="text-sm font-semibold text-[#091326]">
              ArgusSiteSentinel
            </p>
            <p className="leading-5">
              Website and API uptime monitoring, incident management, and opt-in
              public status pages.
            </p>
          </div>

          <div className="flex flex-wrap gap-12">
            <nav aria-label="Account access" className="flex flex-col gap-2">
              <p className="font-semibold text-[#091326]">Access</p>
              <Link
                href="/register"
                className="hover:text-[#1649d8] hover:underline"
              >
                Create Account
              </Link>
              <Link
                href="/login"
                className="hover:text-[#1649d8] hover:underline"
              >
                Sign In
              </Link>
              <Link
                href="/forgot-password"
                className="hover:text-[#1649d8] hover:underline"
              >
                Reset Password
              </Link>
            </nav>

            <nav aria-label="Legal" className="flex flex-col gap-2">
              <p className="font-semibold text-[#091326]">Legal</p>
              <Link
                href="/privacy"
                className="hover:text-[#1649d8] hover:underline"
              >
                Privacy Policy
              </Link>
              <Link
                href="/terms"
                className="hover:text-[#1649d8] hover:underline"
              >
                Terms of Service
              </Link>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}
