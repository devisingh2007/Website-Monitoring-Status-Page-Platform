import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Loader2,
  Wrench,
  XCircle,
} from "lucide-react";
import { formatDateTime } from "@/lib/format";
import { getPublicStatusPageBySlug } from "@/lib/queries/status-page";

type StatusRouteProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: StatusRouteProps): Promise<Metadata> {
  const { slug } = await params;
  const statusPage = await getPublicStatusPageBySlug(slug);

  if (!statusPage) {
    notFound();
  }

  return {
    title: `${statusPage.name} Status`,
    description:
      statusPage.description ||
      `Live service status and recent incident history for ${statusPage.name}.`,
    robots: statusPage.publicStatusNoIndex
      ? { index: false, follow: false }
      : { index: true, follow: true },
  };
}

function getBannerConfig(
  overallStatus: "operational" | "degraded" | "outage" | "maintenance",
) {
  switch (overallStatus) {
    case "maintenance":
      return {
        label: "Scheduled Maintenance Underway",
        className: "border-amber-200 bg-amber-50 text-amber-900",
        Icon: Wrench,
      };
    case "outage":
      return {
        label: "Major Service Outage Detected",
        className: "border-red-200 bg-red-50 text-red-800",
        Icon: XCircle,
      };
    case "degraded":
      return {
        label: "Partial Service Degradation",
        className: "border-orange-200 bg-orange-50 text-orange-900",
        Icon: AlertTriangle,
      };
    default:
      return {
        label: "All Systems Operational",
        className: "border-emerald-200 bg-emerald-50 text-emerald-800",
        Icon: CheckCircle2,
      };
  }
}

async function PublicStatusContent({ params }: StatusRouteProps) {
  const { slug } = await params;
  const statusPage = await getPublicStatusPageBySlug(slug);

  if (!statusPage) {
    notFound();
  }

  const banner = getBannerConfig(statusPage.overallStatus);
  const BannerIcon = banner.Icon;

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          {statusPage.name} Status
        </h1>
        {statusPage.description && (
          <p className="text-sm text-slate-600">{statusPage.description}</p>
        )}
      </div>

      <section
        aria-label="Overall system status"
        className={`flex items-start gap-3 rounded-2xl border p-5 ${banner.className}`}
      >
        <BannerIcon size={22} className="mt-0.5 shrink-0" aria-hidden="true" />
        <div>
          <p className="text-base font-bold">{banner.label}</p>
          {statusPage.maintenanceMode && statusPage.maintenanceMessage && (
            <p className="mt-1 text-sm">{statusPage.maintenanceMessage}</p>
          )}
        </div>
      </section>

      <section aria-labelledby="components-heading" className="space-y-3">
        <h2
          id="components-heading"
          className="text-lg font-semibold text-slate-900"
        >
          Monitored Services
        </h2>

        {statusPage.monitors.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            No active public service monitors are configured for this project.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white shadow-sm">
            {statusPage.monitors.map((monitor) => (
              <div
                key={monitor.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
              >
                <div>
                  <p className="font-semibold text-slate-900">{monitor.name}</p>
                  <p className="mt-0.5 text-xs uppercase tracking-wide text-slate-500">
                    {monitor.type}
                    {monitor.lastCheckedAt
                      ? ` · Checked ${formatDateTime(monitor.lastCheckedAt)}`
                      : ""}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  {monitor.uptime24h !== null && (
                    <span className="text-xs font-medium text-slate-600">
                      24h Uptime: {monitor.uptime24h}%
                    </span>
                  )}

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                      monitor.status === "operational"
                        ? "bg-emerald-50 text-emerald-700"
                        : monitor.status === "down"
                          ? "bg-red-50 text-red-700"
                          : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {monitor.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="incidents-heading" className="space-y-3">
        <h2
          id="incidents-heading"
          className="text-lg font-semibold text-slate-900"
        >
          Recent Incidents (Last 7 Days)
        </h2>

        {statusPage.incidents.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            No recent incidents reported.
          </div>
        ) : (
          <div className="space-y-3">
            {statusPage.incidents.map((incident) => (
              <div
                key={incident.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-slate-900">
                    {incident.title}
                  </p>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize text-slate-700">
                    {incident.status}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                  <span>Service: {incident.monitorName}</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock3 size={12} aria-hidden="true" />
                    Started {formatDateTime(incident.startedAt)}
                  </span>
                  {incident.resolvedAt && (
                    <span>Resolved {formatDateTime(incident.resolvedAt)}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function PublicStatusPage(props: StatusRouteProps) {
  return (
    <div className="min-h-dvh bg-slate-50">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:rounded-xl focus:bg-blue-600 focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-xl px-1 py-1 text-slate-900"
          >
            <div className="relative h-8 w-8 shrink-0">
              <Image
                src="/ArgusSiteSentinel-logo.png"
                alt="ArgusSiteSentinel logo"
                fill
                sizes="32px"
                className="object-contain"
              />
            </div>
            <span className="text-base font-bold tracking-tight">
              ArgusSiteSentinel
            </span>
          </Link>

          <Link
            href="/login"
            className="text-xs font-semibold text-blue-600 hover:underline"
          >
            Sign In
          </Link>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-4xl px-4 py-10 outline-none sm:px-6"
      >
        <Suspense
          fallback={
            <div className="flex min-h-64 items-center justify-center gap-2 text-sm text-slate-600">
              <Loader2
                size={18}
                className="animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
              Loading status page...
            </div>
          }
        >
          <PublicStatusContent params={props.params} />
        </Suspense>
      </main>

      <footer className="border-t border-slate-200 px-4 py-6 text-center text-xs text-slate-600 sm:px-6">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2">
          <span>Powered by ArgusSiteSentinel</span>
          <nav aria-label="Footer" className="flex items-center gap-4">
            <Link href="/privacy" className="hover:underline">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:underline">
              Terms of Service
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
