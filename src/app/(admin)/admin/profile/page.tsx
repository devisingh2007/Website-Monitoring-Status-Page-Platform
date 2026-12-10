import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import ProfilePageContent from "@/components/auth/ProfilePageContent";

export default function AdminProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-64 items-center justify-center gap-2.5 text-sm text-slate-500">
          <Loader2 size={20} className="animate-spin" />
          Loading account details...
        </div>
      }
    >
      <ProfilePageContent requiredRole="admin" />
    </Suspense>
  );
}
