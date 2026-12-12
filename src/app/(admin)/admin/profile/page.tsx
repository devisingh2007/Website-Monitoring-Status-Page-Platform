import type { Metadata } from "next";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import ProfilePageContent from "@/components/auth/ProfilePageContent";

export const metadata: Metadata = {
  title: "Admin Account & Security",
  description: "Manage administrator profile details and security credentials.",
};

export default function AdminProfilePage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          Account &amp; Security
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your personal profile information and update your password.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="flex min-h-64 items-center justify-center gap-2.5 text-sm text-slate-500">
            <Loader2 size={20} className="animate-spin" />
            Loading account details...
          </div>
        }
      >
        <ProfilePageContent requiredRole="admin" hideHeader />
      </Suspense>
    </div>
  );
}
