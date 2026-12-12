import type { Metadata } from "next";
import { Suspense, ViewTransition } from "react";
import { Loader2 } from "lucide-react";
import AdminOverviewClient from "@/components/admin/AdminOverviewClient";

export const metadata: Metadata = {
  title: "Admin Overview",
  description: "Platform-wide monitoring, users, and system health overview.",
};
import { requirePageUser } from "@/lib/auth/guards";
import { getAdminOverviewData } from "@/lib/queries/admin";

async function AdminOverviewContent() {
  await requirePageUser("admin");
  const overview = await getAdminOverviewData();

  return (
    <ViewTransition>
      <AdminOverviewClient initialData={overview} hideHeader />
    </ViewTransition>
  );
}

export default function AdminOverviewPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Platform Overview
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          System health, account activity, and global monitor telemetry.
        </p>
      </header>

      <Suspense
        fallback={
          <div className="flex min-h-64 items-center justify-center gap-2.5 text-sm text-slate-500">
            <Loader2 size={20} className="animate-spin" />
            Loading platform overview...
          </div>
        }
      >
        <AdminOverviewContent />
      </Suspense>
    </div>
  );
}
