"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  ShieldCheck,
} from "lucide-react";

interface SetupStatusResponse {
  success: boolean;
  data?: {
    needsAdminSetup: boolean;
    requiresSetupSecret: boolean;
  };
}

interface LoginResponse {
  success: boolean;
  message?: string;
  data?: {
    id: string;
    name: string;
    email: string;
    role: "admin" | "client";
    isActive: boolean;
  };
}

function getSafeRedirectPath(
  nextParam: string | null,
  role: "admin" | "client",
): string {
  const defaultPath = role === "admin" ? "/admin" : "/dashboard";

  if (!nextParam || !nextParam.startsWith("/") || nextParam.startsWith("//")) {
    return defaultPath;
  }

  if (role !== "admin" && nextParam.startsWith("/admin")) {
    return defaultPath;
  }

  if (
    nextParam.startsWith("/login") ||
    nextParam.startsWith("/register") ||
    nextParam.startsWith("/setup-admin")
  ) {
    return defaultPath;
  }

  return nextParam;
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-60 items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 size={18} className="animate-spin" />
          Loading sign-in form...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let isCurrent = true;

    fetch("/api/auth/setup-admin", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((res) => res.json() as Promise<SetupStatusResponse>)
      .then((result) => {
        if (isCurrent && result.success && result.data) {
          setNeedsAdminSetup(result.data.needsAdminSetup);
        }
      })
      .catch(() => {
        // Non-blocking hint check; ignore transient errors on login screen
      });

    return () => {
      isCurrent = false;
      controller.abort();
    };
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Please enter both email and password.");
      return;
    }

    try {
      setSubmitting(true);

      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail, password }),
      });

      const result = (await response.json()) as LoginResponse;

      if (!response.ok || !result.success || !result.data) {
        throw new Error(result.message || "Failed to log in.");
      }

      const targetPath = getSafeRedirectPath(nextParam, result.data.role);
      router.replace(targetPath);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong during login.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Sign in to your account</h1>
        <p className="mt-1 text-sm text-slate-500">
          Enter your credentials to access your monitoring panel.
        </p>
      </div>

      {needsAdminSetup && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
          <div className="flex items-start gap-2.5">
            <ShieldCheck size={18} className="mt-0.5 shrink-0 text-amber-700" />
            <div className="space-y-1">
              <p className="font-medium">Initial Admin setup is pending</p>
              <p className="text-xs text-amber-800">
                No admin account exists yet. Create the first administrator
                account before managing clients.
              </p>
              <Link
                href="/setup-admin"
                className="inline-block text-xs font-semibold text-amber-900 underline hover:text-amber-700"
              >
                Go to Admin Setup →
              </Link>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
        >
          <AlertCircle size={17} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="login-email"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 size={17} className="animate-spin" />
              Signing in...
            </>
          ) : (
            <>
              <LogIn size={17} />
              Sign In
            </>
          )}
        </button>
      </form>

      <div className="border-t border-slate-100 pt-4 text-center text-sm text-slate-500">
        New client?{" "}
        <Link
          href="/register"
          className="font-semibold text-blue-600 hover:text-blue-700 hover:underline"
        >
          Create Client Account
        </Link>
      </div>
    </div>
  );
}
