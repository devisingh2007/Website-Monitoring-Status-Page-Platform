import type { Metadata } from "next";
import { Suspense, ViewTransition } from "react";
import { redirect } from "next/navigation";
import DashboardClient from "@/components/dashboard/DashboardClient";
import { getCurrentUser } from "@/lib/auth/guards";
import { getDashboardData } from "@/lib/queries/dashboard";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Overview of monitor uptime, response times, and active incidents.",
};

const SERVER_TIME_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  timeZone: "Asia/Kolkata",
});

function DashboardLoadingSkeleton() {
  return (
    <div className="space-y-8">
      <div className="flex justify-end">
        <div className="h-9 w-32 animate-pulse rounded-xl bg-slate-200" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((card) => (
          <div
            key={card}
            className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white"
          />
        ))}
      </div>

      <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
    </div>
  );
}

async function DashboardStreamContent() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role === "admin") {
    redirect("/admin");
  }

  const data = await getDashboardData(user);
  const initialUpdatedAt = SERVER_TIME_FORMATTER.format(new Date());

  return (
    <ViewTransition>
      <DashboardClient
        initialData={data}
        initialUpdatedAt={initialUpdatedAt}
        hideHeader
      />
    </ViewTransition>
  );
}

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header>
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
            Monitoring Workspace
          </span>
        </div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
          Dashboard Overview
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Monitor your websites and APIs from one place.
        </p>
      </header>

      <Suspense fallback={<DashboardLoadingSkeleton />}>
        <DashboardStreamContent />
      </Suspense>
    </div>
  );
}
