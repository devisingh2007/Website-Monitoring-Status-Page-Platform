import type { Metadata } from "next";
import Link from "next/link";

export const ensureStatic = "prefetch";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Terms governing acceptable use and operation of ArgusSiteSentinel.",
  alternates: {
    canonical: "/terms",
  },
};

export default function TermsOfServicePage() {
  return (
    <article className="space-y-6 text-sm leading-6 text-slate-600">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
          Legal Notice — Template Pending Legal Review
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Terms of Service
        </h1>
        <p className="mt-2 text-xs text-slate-500">
          Last updated: December 2026
        </p>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
        <strong>Notice:</strong> This document is placeholder legal copy
        provided with the ArgusSiteSentinel application and must be reviewed and
        tailored by qualified legal counsel before production launch.
      </div>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">
          1. Authorized Monitoring Only
        </h2>
        <p>
          You agree to configure monitors only for endpoints, APIs, and web
          services that you own or have explicit authorization to probe. Private
          network, loopback, and metadata targets are blocked by server policy.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">
          2. Account Responsibility
        </h2>
        <p>
          You are responsible for safeguarding your account credentials and
          ensuring workspace administrators manage access appropriately.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">
          3. Service Availability
        </h2>
        <p>
          Monitoring checks, incident tracking, and alert delivery are provided
          on a best-effort basis and should be complemented by redundant
          operational safeguards for safety-critical workloads.
        </p>
      </section>

      <div className="border-t border-slate-200 pt-5 text-xs text-slate-500">
        See also our{" "}
        <Link
          href="/privacy"
          className="font-semibold text-blue-600 hover:underline"
        >
          Privacy Policy
        </Link>
        .
      </div>
    </article>
  );
}
