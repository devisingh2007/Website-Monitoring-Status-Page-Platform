import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import MonitorsListClient from "@/components/monitors/MonitorsListClient";
import { requirePageUser } from "@/lib/auth/guards";
import { getMonitorsList } from "@/lib/queries/monitors";

async function MonitorsPageContent() {
  const user = await requirePageUser("client");
  const monitors = await getMonitorsList(user);

  return <MonitorsListClient initialMonitors={monitors} />;
}

export default function MonitorsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-64 items-center justify-center gap-3 text-slate-500">
          <Loader2 size={22} className="animate-spin" />
          Loading monitors...
        </div>
      }
    >
      <MonitorsPageContent />
    </Suspense>
  );
}
