"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
} from "lucide-react";

interface SetupStatusResponse {
  success: boolean;
  message?: string;
  data?: {
    needsAdminSetup: boolean;
    requiresSetupSecret: boolean;
  };
}

interface SetupAdminSubmitResponse {
  success: boolean;
  message?: string;
}

export default function SetupAdminPage() {
  const router = useRouter();

  const [checking, setChecking] = useState(true);
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);
  const [requiresSetupSecret, setRequiresSetupSecret] = useState(false);
  const [statusError, setStatusError] = useState("");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [setupSecret, setSetupSecret] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    let isCurrent = true;

    fetch("/api/auth/setup-admin", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (res) => {
        const result = (await res.json()) as SetupStatusResponse;
        if (!res.ok || !result.success || !result.data) {
          throw new Error(
            result.message || "Failed to check admin setup status.",
          );
        }
        return result.data;
      })
      .then((data) => {
        if (isCurrent) {
          setNeedsAdminSetup(data.needsAdminSetup);
          setRequiresSetupSecret(data.requiresSetupSecret);
        }
      })
      .catch((err) => {
        if (isCurrent && err instanceof Error && err.name !== "AbortError") {
          setStatusError(err.message);
        }
      })
      .finally(() => {
        if (isCurrent) {
          setChecking(false);
        }
      });

    return () => {
      isCurrent = false;
      controller.abort();
    };
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setError("Name must be at least 2 characters.");
      return;
    }

    if (!trimmedEmail) {
      setError("Please enter a valid email address.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (requiresSetupSecret && !setupSecret.trim()) {
      setError("Admin setup secret is required.");
      return;
    }

    try {
      setSubmitting(true);

      const response = await fetch("/api/auth/setup-admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          password,
          ...(requiresSetupSecret ? { setupSecret: setupSecret.trim() } : {}),
        }),
      });

      const result = (await response.json()) as SetupAdminSubmitResponse;

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Failed to create initial admin account.",
        );
      }

      router.replace("/admin");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong during admin setup.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (checking) {
    return (
      <div className="flex min-h-56 items-center justify-center gap-2.5 text-sm text-slate-500">
        <Loader2 size={18} className="animate-spin" />
        Checking setup status...
      </div>
    );
  }

  if (statusError) {
    return (
      <div className="space-y-4">
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
        >
          <AlertCircle size={17} className="mt-0.5 shrink-0" />
          <span>{statusError}</span>
        </div>
        <Link
          href="/login"
          className="flex w-full items-center justify-center rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Back to Sign In
        </Link>
      </div>
    );
  }

  if (!needsAdminSetup) {
    return (
      <div className="space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-green-100 text-green-700">
          <CheckCircle2 size={24} />
        </div>
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Initial Admin Already Configured
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            This platform already has an administrator account. Setup is locked
            for security.
          </p>
        </div>
        <Link
          href="/login"
          className="flex w-full items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          Go to Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
          <ShieldCheck size={14} />
          One-Time Platform Setup
        </div>
        <h1 className="text-xl font-bold text-slate-900">
          Create Initial Admin
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Set up the primary administrator account to unlock the Admin Panel.
        </p>
      </div>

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
            htmlFor="admin-name"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Admin full name
          </label>
          <input
            id="admin-name"
            type="text"
            autoComplete="name"
            required
            minLength={2}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Platform Administrator"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        <div>
          <label
            htmlFor="admin-email"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Admin email address
          </label>
          <input
            id="admin-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@example.com"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        <div>
          <label
            htmlFor="admin-password"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="admin-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={128}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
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

        <div>
          <label
            htmlFor="admin-confirm-password"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Confirm password
          </label>
          <input
            id="admin-confirm-password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={128}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter password"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        {requiresSetupSecret && (
          <div>
            <label
              htmlFor="admin-setup-secret"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Admin Setup Secret
            </label>
            <input
              id="admin-setup-secret"
              type="password"
              required
              value={setupSecret}
              onChange={(e) => setSetupSecret(e.target.value)}
              placeholder="Enter ADMIN_SETUP_SECRET"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 size={17} className="animate-spin" />
              Creating admin account...
            </>
          ) : (
            <>
              <ShieldCheck size={17} />
              Create Admin Account
            </>
          )}
        </button>
      </form>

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
