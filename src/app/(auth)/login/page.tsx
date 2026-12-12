import type { Metadata } from "next";
import { Suspense } from "react";
import { io } from "next/cache";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import LoginClient from "@/components/auth/LoginClient";
import { getAdminSetupStatus } from "@/lib/queries/auth";

export const metadata: Metadata = {
  title: "Sign In",
  description:
    "Sign in to ArgusSiteSentinel to monitor websites, APIs, and uptime incidents.",
  alternates: {
    canonical: "/login",
  },
};

type LoginSearchParams = Promise<{ next?: string | string[] }>;

async function LoginContent({
  searchParams,
}: {
  searchParams: LoginSearchParams;
}) {
  await io();
  const [setupStatus, resolvedSearchParams] = await Promise.all([
    getAdminSetupStatus(),
    searchParams,
  ]);

  const rawNext = resolvedSearchParams.next;
  const nextParam =
    typeof rawNext === "string"
      ? rawNext
      : Array.isArray(rawNext) && rawNext.length > 0
        ? rawNext[0]
        : null;

  return (
    <LoginClient
      initialNeedsAdminSetup={setupStatus.needsAdminSetup}
      nextParam={nextParam}
      hideHeader
      hideFooter
    />
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: LoginSearchParams;
}) {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          Sign in to your account
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Enter your credentials to access your monitoring panel.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 size={18} className="animate-spin" aria-hidden="true" />
            Loading sign-in form...
          </div>
        }
      >
        <LoginContent searchParams={searchParams} />
      </Suspense>

      <div className="border-t border-slate-100 pt-4 text-center text-sm text-slate-500">
        New client?{" "}
        <Link
          href="/register"
          className="font-semibold text-blue-600 hover:text-blue-700 hover:underline"
        >
          Create Client Account
        </Link>
      </div>
    </div>
  );
}
