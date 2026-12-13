import type { Metadata } from "next";
import Link from "next/link";

export const ensureStatic = "prefetch";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How ArgusSiteSentinel collects, uses, and protects account and monitoring data.",
  alternates: {
    canonical: "/privacy",
  },
};

export default function PrivacyPolicyPage() {
  return (
    <article className="space-y-6 text-sm leading-6 text-slate-600">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
          Legal Notice — Template Pending Legal Review
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Privacy Policy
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
          1. Data We Collect
        </h2>
        <p>
          When you register or operate a workspace, ArgusSiteSentinel stores
          your name, email address, securely hashed password credentials, and
          role assignment, along with the projects, monitor endpoint URLs, check
          results, and incident logs you configure.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">
          2. Essential Cookies &amp; Telemetry
        </h2>
        <p>
          ArgusSiteSentinel uses a strictly necessary <code>httpOnly</code>{" "}
          authentication cookie to maintain your signed session and CSRF/origin
          checks to protect mutations. Core Web Vitals telemetry and analytics
          operate without advertising or cross-site tracking cookies.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">
          3. Retention &amp; Security
        </h2>
        <p>
          Check result telemetry is retained according to your workspace
          retention settings. Passwords are salted and hashed with{" "}
          <code>scrypt</code>, and server secrets are isolated from client
          bundles.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">
          4. Your Rights &amp; Contact
        </h2>
        <p>
          Authorized users may request access, correction, or deletion of
          workspace account data through their workspace administrator.
        </p>
      </section>

      <div className="border-t border-slate-200 pt-5 text-xs text-slate-500">
        See also our{" "}
        <Link
          href="/terms"
          className="font-semibold text-blue-600 hover:underline"
        >
          Terms of Service
        </Link>
        .
      </div>
    </article>
  );
}
