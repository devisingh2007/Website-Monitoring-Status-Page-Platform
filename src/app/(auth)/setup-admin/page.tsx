import { Suspense } from "react";
import { io } from "next/cache";
import { Loader2 } from "lucide-react";
import SetupAdminClient from "@/components/auth/SetupAdminClient";
import { getAdminSetupStatus } from "@/lib/queries/auth";

async function SetupAdminContent() {
  await io();
  const status = await getAdminSetupStatus();

  return <SetupAdminClient initialStatus={status} />;
}

export default function SetupAdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-56 items-center justify-center gap-2.5 text-sm text-slate-500">
          <Loader2 size={18} className="animate-spin" />
          Checking setup status...
        </div>
      }
    >
      <SetupAdminContent />
    </Suspense>
  );
}
