import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { redirect } from "next/navigation";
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
    />
  );
}

export default function AdminSettingsPage() {
  return (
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
  );
}
