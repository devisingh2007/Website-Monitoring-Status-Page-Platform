import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
  CheckCircle2,
  FolderKanban,
  Globe,
  KeyRound,
  Lock,
  Server,
  ShieldCheck,
  Users,
} from "lucide-react";
import LandingFaq from "@/components/landing/LandingFaq";
import LandingHeader from "@/components/landing/LandingHeader";
import LandingPreview from "@/components/landing/LandingPreview";
import {
  CAPABILITIES,
  FAQ_ITEMS,
  PLATFORM_SPECS,
  SECURITY_CONTROLS,
  WORKFLOW_STEPS,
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

const CAPABILITY_ICONS: Record<string, React.ElementType> = {
  probes: Activity,
  incidents: AlertTriangle,
  analytics: BarChart3,
  "status-pages": Globe,
  alerts: Bell,
  governance: FolderKanban,
};

const SECURITY_ICONS: Record<string, React.ElementType> = {
  ssrf: ShieldCheck,
  locking: Server,
  auth: KeyRound,
  csrf: Lock,
};

export default function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:rounded-xl focus:bg-blue-600 focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      <Suspense fallback={null}>
        <RedirectIfAuthenticated />
      </Suspense>

      <LandingHeader />

      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        {/* Hero */}
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-10 lg:px-8">
            <div className="space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-800">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-emerald-600"
                />
                Website &amp; API Reliability Platform
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.1]">
                Monitor every endpoint. Catch outages before your users do.
              </h1>

              <p className="max-w-xl text-base leading-7 text-slate-600 sm:text-lg">
                ArgusSiteSentinel gives teams and operators project-scoped
                HTTP(S) health checks, automated incident timelines, 24h–90d
                uptime analytics, and opt-in public status pages—backed by
                SSRF-hardened probe validation.
              </p>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  href="/register"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700"
                >
                  Create Client Account
                  <ArrowRight size={17} aria-hidden="true" />
                </Link>

                <Link
                  href="/login"
                  className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
                >
                  Sign In to Workspace
                </Link>
              </div>

              <ul
                aria-label="Key platform highlights"
                className="grid grid-cols-1 gap-2.5 pt-2 text-sm text-slate-600 sm:grid-cols-2"
              >
                {[
                  "Self-service client workspace registration",
                  "Scheduled 5–30 min & on-demand checks",
                  "Automated 3-failure incident creation",
                  "Opt-in /status/[slug] public pages",
                ].map((point) => (
                  <li key={point} className="flex items-center gap-2">
                    <CheckCircle2
                      size={16}
                      className="shrink-0 text-emerald-700"
                      aria-hidden="true"
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-6">
              <LandingPreview />
            </div>
          </div>
        </section>

        {/* Platform Specs Strip */}
        <section
          aria-label="Platform capabilities overview"
          className="border-b border-slate-200 bg-slate-50"
        >
          <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
            {PLATFORM_SPECS.map((spec) => (
              <div
                key={spec.label}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <p className="text-2xl font-bold tracking-tight text-blue-700">
                  {spec.value}
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {spec.label}
                </p>
                <p className="mt-1.5 text-xs leading-5 text-slate-600">
                  {spec.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Features Grid */}
        <section
          id="features"
          aria-labelledby="features-heading"
          className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
        >
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
              Platform Capabilities
            </p>
            <h2
              id="features-heading"
              className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
            >
              Everything needed for uptime monitoring and incident visibility
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">
              Built around reliable scheduled checks, clear analytics, and
              disciplined incident response—without exposing private
              infrastructure details.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((item) => {
              const Icon = CAPABILITY_ICONS[item.id] ?? Activity;
              return (
                <article
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="rounded-xl bg-blue-50 p-2.5 text-blue-700">
                        <Icon size={20} aria-hidden="true" />
                      </div>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                        {item.badge}
                      </span>
                    </div>

                    <h3 className="mt-4 text-lg font-semibold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      {item.description}
                    </p>
                  </div>

                  <ul className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                    {item.highlights.map((highlight) => (
                      <li key={highlight} className="flex items-start gap-2">
                        <CheckCircle2
                          size={14}
                          className="mt-0.5 shrink-0 text-emerald-700"
                          aria-hidden="true"
                        />
                        <span>{highlight}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          aria-labelledby="workflow-heading"
          className="border-y border-slate-200 bg-white"
        >
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                  Getting Started
                </p>
                <h2
                  id="workflow-heading"
                  className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
                >
                  From zero to live endpoint monitoring in three steps
                </h2>
              </div>

              <Link
                href="/register"
                className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-blue-700 hover:underline"
              >
                Start with a Client Account
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
              {WORKFLOW_STEPS.map((step) => (
                <div
                  key={step.step}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6"
                >
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-xs font-bold text-white">
                    {step.step}
                  </span>
                  <h3 className="mt-4 text-lg font-semibold text-slate-900">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    {step.description}
                  </p>
                  <p className="mt-4 border-t border-slate-200 pt-3 text-xs leading-5 text-slate-600">
                    {step.detail}
                  </p>
                </div>
              ))}
            </div>

            {/* Roles comparison */}
            <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-blue-50 p-2.5 text-blue-700">
                    <FolderKanban size={20} aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Client Workspace
                    </h3>
                    <p className="text-xs text-slate-600">
                      Self-service signup at /register
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-sm leading-6 text-slate-600">
                  Manage your own projects, configure website and API monitors,
                  run manual checks, inspect 24h–90d analytics and check
                  execution logs, track incidents, and enable per-project public
                  status pages.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-slate-100 p-2.5 text-slate-700">
                    <Users size={20} aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Platform Administration
                    </h3>
                    <p className="text-xs text-slate-600">
                      Dedicated /admin governance panel
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-sm leading-6 text-slate-600">
                  Oversee all workspace users and projects, tune global check
                  defaults, configure Resend email alerts and log retention
                  windows, toggle workspace maintenance mode, and inspect
                  platform health.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Security & Engineering Reliability */}
        <section
          id="security"
          aria-labelledby="security-heading"
          className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
        >
          <div className="overflow-hidden rounded-3xl bg-slate-900 px-6 py-12 text-slate-100 shadow-lg sm:px-10 lg:px-12">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-300">
                Security &amp; Reliability Architecture
              </p>
              <h2
                id="security-heading"
                className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl"
              >
                Engineered for safe probing and isolated multi-tenant access
              </h2>
              <p className="mt-3 text-sm leading-6 text-slate-300 sm:text-base">
                Probing arbitrary user-configured URLs introduces real network
                and concurrency risks. ArgusSiteSentinel enforces strict
                validation and locking across every check and session.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2">
              {SECURITY_CONTROLS.map((control) => {
                const Icon = SECURITY_ICONS[control.id] ?? ShieldCheck;
                return (
                  <div
                    key={control.id}
                    className="rounded-2xl border border-slate-700/80 bg-slate-800/70 p-6"
                  >
                    <div className="flex items-center gap-3">
                      <div className="rounded-xl bg-blue-500/20 p-2.5 text-blue-300">
                        <Icon size={20} aria-hidden="true" />
                      </div>
                      <h3 className="text-base font-semibold text-white">
                        {control.title}
                      </h3>
                    </div>

                    <p className="mt-3 text-sm leading-6 text-slate-300">
                      {control.description}
                    </p>

                    <p className="mt-4 font-mono text-xs text-blue-300">
                      {control.codeHint}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section
          id="faq"
          aria-labelledby="faq-heading"
          className="mx-auto max-w-4xl px-4 pb-16 sm:px-6 lg:px-8"
        >
          <div className="mb-8 text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
              Frequently Asked Questions
            </p>
            <h2
              id="faq-heading"
              className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
            >
              Common questions before you sign in
            </h2>
          </div>

          <LandingFaq items={FAQ_ITEMS} />
        </section>

        {/* Final Call to Action */}
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-6 rounded-3xl border border-blue-200 bg-blue-50/70 p-8 sm:p-10 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                Ready to start monitoring your websites and APIs?
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-700 sm:text-base">
                Create a client account to organize your first project and
                monitor, or sign in to resume managing your active endpoints.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/register"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700"
              >
                Create Client Account
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
              >
                Sign In
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white px-4 py-8 text-xs text-slate-600 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="font-semibold text-slate-900">ArgusSiteSentinel</p>
            <p className="mt-1">
              Website &amp; API Monitoring, Incident Management, and Opt-In
              Status Pages.
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-5 font-medium"
          >
            <Link
              href="/register"
              className="hover:text-slate-900 hover:underline"
            >
              Create Account
            </Link>
            <Link
              href="/login"
              className="hover:text-slate-900 hover:underline"
            >
              Sign In
            </Link>
            <Link
              href="/forgot-password"
              className="hover:text-slate-900 hover:underline"
            >
              Reset Password
            </Link>
            <Link
              href="/privacy"
              className="hover:text-slate-900 hover:underline"
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms"
              className="hover:text-slate-900 hover:underline"
            >
              Terms of Service
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
