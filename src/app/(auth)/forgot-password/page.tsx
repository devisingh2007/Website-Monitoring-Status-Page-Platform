import type { Metadata } from "next";
import Link from "next/link";
import ForgotPasswordClient from "@/components/auth/ForgotPasswordClient";

export const ensureStatic = "prefetch";

export const metadata: Metadata = {
  title: "Forgot Password",
  description:
    "Request a single-use password reset link for your ArgusSiteSentinel account.",
  alternates: {
    canonical: "/forgot-password",
  },
};

export default function ForgotPasswordPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          Reset your password
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Enter your account email and we will send single-use reset
          instructions.
        </p>
      </div>

      <ForgotPasswordClient />

      <div className="border-t border-slate-100 pt-4 text-center text-sm text-slate-500">
        Remembered your password?{" "}
        <Link
          href="/login"
          className="font-semibold text-blue-600 hover:text-blue-700 hover:underline"
        >
          Back to Sign In
        </Link>
      </div>
    </div>
  );
}
