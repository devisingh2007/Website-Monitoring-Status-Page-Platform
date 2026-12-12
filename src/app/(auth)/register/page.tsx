import type { Metadata } from "next";
import Link from "next/link";
import RegisterClient from "@/components/auth/RegisterClient";

export const ensureStatic = "prefetch";

export const metadata: Metadata = {
  title: "Create Account",
  description:
    "Create an ArgusSiteSentinel workspace account to start monitoring websites and APIs.",
  alternates: {
    canonical: "/register",
  },
};

export default function RegisterPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          Create Client Account
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Start monitoring your websites, APIs, and incidents.
        </p>
      </div>

      <RegisterClient hideHeader hideFooter />

      <div className="border-t border-slate-100 pt-4 text-center text-sm text-slate-500">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-blue-600 hover:text-blue-700 hover:underline"
        >
          Sign In
        </Link>
      </div>
    </div>
  );
}
