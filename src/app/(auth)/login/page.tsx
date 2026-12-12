import type { Metadata } from "next";
import { Suspense } from "react";
import { io } from "next/cache";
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
    />
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: LoginSearchParams;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-60 items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 size={18} className="animate-spin" />
          Loading sign-in form...
        </div>
      }
    >
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}
