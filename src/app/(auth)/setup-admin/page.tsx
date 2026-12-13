import type { Metadata } from "next";
import { Suspense } from "react";
import { io } from "next/cache";
import { Loader2, ShieldCheck } from "lucide-react";
import SetupAdminClient from "@/components/auth/SetupAdminClient";
import { getAdminSetupStatus } from "@/lib/queries/auth";

export const metadata: Metadata = {
  title: "Initial Admin Setup",
  description:
    "Configure the initial administrator account for ArgusSiteSentinel.",
  robots: {
    index: false,
    follow: false,
  },
};

async function SetupAdminContent() {
  await io();
  const status = await getAdminSetupStatus();

  return <SetupAdminClient initialStatus={status} hideHeader />;
}

export default function SetupAdminPage() {
  return (
    <div className="space-y-5">
      <div>
        <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
          <ShieldCheck size={14} />
          One-Time Platform Setup
        </div>
        <h1 className="text-xl font-bold text-slate-900">
          Create Initial Admin
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Set up the primary administrator account to unlock the Admin Panel.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="flex min-h-48 items-center justify-center gap-2.5 text-sm text-slate-500">
            <Loader2 size={18} className="animate-spin" />
            Checking setup status...
          </div>
        }
      >
        <SetupAdminContent />
      </Suspense>
    </div>
  );
}
