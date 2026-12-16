import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/guards";

export const ensureStatic = "shell";

export const metadata: Metadata = {
  title: "Account Access",
};

async function RedirectIfAuthenticated() {
  const user = await getCurrentUser();

  if (user) {
    redirect(user.role === "admin" ? "/admin" : "/dashboard");
  }

  return null;
}

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-slate-50 px-4 py-10">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:rounded-xl focus:bg-blue-600 focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      <Suspense fallback={null}>
        <RedirectIfAuthenticated />
      </Suspense>

      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <Link
            href="/"
            className="flex items-center gap-3 rounded-xl px-2 py-1"
          >
            <div className="relative h-11 w-11 shrink-0">
              <Image
                src="/ArgusSiteSentinel-logo.png"
                alt="ArgusSiteSentinel logo"
                fill
                preload={true}
                sizes="44px"
                className="object-contain"
              />
            </div>
            <span className="text-xl font-bold tracking-tight text-slate-900">
              ArgusSiteSentinel
            </span>
          </Link>
          <p className="mt-2 text-sm text-slate-500">
            Website Monitoring &amp; Incident Management Platform
          </p>
        </div>

        <main
          id="main-content"
          tabIndex={-1}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm outline-none sm:p-8"
        >
          {children}
        </main>

        <footer className="flex items-center justify-center gap-4 text-xs text-slate-500">
          <Link href="/" className="hover:text-slate-700 hover:underline">
            Home
          </Link>
          <span aria-hidden="true">·</span>
          <Link
            href="/privacy"
            className="hover:text-slate-700 hover:underline"
          >
            Privacy Policy
          </Link>
          <span aria-hidden="true">·</span>
          <Link href="/terms" className="hover:text-slate-700 hover:underline">
            Terms of Service
          </Link>
        </footer>
      </div>
    </div>
  );
}
