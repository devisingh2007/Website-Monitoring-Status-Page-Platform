import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/guards";

async function SettingsRedirectGate(): Promise<React.ReactNode> {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role === "admin") {
    redirect("/admin/settings");
  }

  redirect("/profile");
}

export default function SettingsRedirectPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-64 items-center justify-center text-sm text-slate-500">
          Redirecting...
        </div>
      }
    >
      <SettingsRedirectGate />
    </Suspense>
  );
}
