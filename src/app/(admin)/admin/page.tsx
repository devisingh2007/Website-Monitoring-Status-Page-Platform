import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import AdminOverviewClient from "@/components/admin/AdminOverviewClient";
import { requirePageUser } from "@/lib/auth/guards";
import { getAdminOverviewData } from "@/lib/queries/admin";

async function AdminOverviewContent() {
  await requirePageUser("admin");
  const overview = await getAdminOverviewData();

  return <AdminOverviewClient initialData={overview} />;
}

export default function AdminOverviewPage() {
  return (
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
  );
}
