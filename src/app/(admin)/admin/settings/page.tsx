import type { Metadata } from "next";
import { Suspense } from "react";
import { Loader2, Settings } from "lucide-react";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Workspace Settings",
  description:
    "Configure default check intervals, retention, alerts, and maintenance.",
};
import WorkspaceSettingsPanel from "@/components/settings/WorkspaceSettingsPanel";
import { getCurrentUser } from "@/lib/auth/guards";
import { getWorkspaceSettingsPayload } from "@/lib/queries/settings";

async function AdminSettingsContent() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role !== "admin") {
    redirect("/dashboard");
  }

  const payload = await getWorkspaceSettingsPayload();

  return (
    <WorkspaceSettingsPanel
      initialData={payload.data}
      initialSystem={payload.system}
      hideHeader
    />
  );
}

export default function AdminSettingsPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex items-center gap-3">
        <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
          <Settings size={24} />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Global Workspace Settings
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Configure platform defaults, alert preferences, retention, and
            maintenance mode.
          </p>
        </div>
      </header>

      <Suspense
        fallback={
          <div className="flex min-h-64 items-center justify-center gap-2.5 text-sm text-slate-500">
            <Loader2 size={20} className="animate-spin" />
            Loading workspace settings...
          </div>
        }
      >
        <AdminSettingsContent />
      </Suspense>
    </div>
  );
}
