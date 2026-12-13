import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import ResetPasswordClient from "@/components/auth/ResetPasswordClient";

export const metadata: Metadata = {
  title: "Set New Password",
  description: "Set a new password for your ArgusSiteSentinel account.",
  robots: {
    index: false,
    follow: false,
  },
};

type ResetSearchParams = Promise<{ token?: string | string[] }>;

async function ResetPasswordContent({
  searchParams,
}: {
  searchParams: ResetSearchParams;
}) {
  const resolved = await searchParams;
  const rawToken = resolved.token;
  const token =
    typeof rawToken === "string"
      ? rawToken
      : Array.isArray(rawToken) && rawToken.length > 0
        ? rawToken[0]
        : "";

  return <ResetPasswordClient token={token} />;
}

export default function ResetPasswordPage({
  searchParams,
}: {
  searchParams: ResetSearchParams;
}) {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Set new password</h1>
        <p className="mt-1 text-sm text-slate-500">
          Choose a strong password for your account. All active sessions will be
          revoked once updated.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="flex min-h-40 items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2
              size={18}
              className="animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            Loading reset form...
          </div>
        }
      >
        <ResetPasswordContent searchParams={searchParams} />
      </Suspense>

      <div className="border-t border-slate-100 pt-4 text-center text-sm text-slate-500">
        <Link
          href="/login"
          className="font-semibold text-blue-600 hover:text-blue-700 hover:underline"
        >
          Return to Sign In
        </Link>
      </div>
    </div>
  );
}
