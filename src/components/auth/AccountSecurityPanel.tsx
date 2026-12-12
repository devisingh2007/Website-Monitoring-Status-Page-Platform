"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  Save,
  Shield,
  User as UserIcon,
} from "lucide-react";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: "admin" | "client";
  isActive: boolean;
}

interface AccountSecurityPanelProps {
  initialProfile?: UserProfile;
  hideHeader?: boolean;
}

interface MeResponse {
  success: boolean;
  message?: string;
  data?: UserProfile;
}

interface ApiActionResponse {
  success: boolean;
  message?: string;
  data?: UserProfile;
}

export default function AccountSecurityPanel({
  initialProfile,
  hideHeader = false,
}: AccountSecurityPanelProps) {
  const router = useRouter();

  const [loading, setLoading] = useState(() => !initialProfile);
  const [loadError, setLoadError] = useState("");
  const [profile, setProfile] = useState<UserProfile | null>(
    () => initialProfile ?? null,
  );

  const [name, setName] = useState(() => initialProfile?.name ?? "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");

  useEffect(() => {
    if (initialProfile) {
      return;
    }

    const controller = new AbortController();
    let isCurrent = true;

    fetch("/api/auth/me", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (res) => {
        const result = (await res.json()) as MeResponse;
        if (!res.ok || !result.success || !result.data) {
          throw new Error(result.message || "Failed to load account profile.");
        }
        return result.data;
      })
      .then((user) => {
        if (isCurrent) {
          setProfile(user);
          setName(user.name);
        }
      })
      .catch((err) => {
        if (isCurrent && err instanceof Error && err.name !== "AbortError") {
          setLoadError(err.message);
        }
      })
      .finally(() => {
        if (isCurrent) {
          setLoading(false);
        }
      });

    return () => {
      isCurrent = false;
      controller.abort();
    };
  }, [initialProfile]);

  async function handleProfileSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileError("");
    setProfileMessage("");

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setProfileError("Full name must be at least 2 characters.");
      return;
    }

    try {
      setSavingProfile(true);

      const response = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmedName }),
      });

      const result = (await response.json()) as ApiActionResponse;
      if (!response.ok || !result.success || !result.data) {
        throw new Error(result.message || "Failed to update profile.");
      }

      setProfile(result.data);
      setName(result.data.name);
      setProfileMessage(result.message || "Profile updated successfully.");
      router.refresh();
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : "Failed to update profile.",
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError("");
    setPasswordMessage("");

    if (!currentPassword) {
      setPasswordError("Please enter your current password.");
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters.");
      return;
    }

    if (newPassword === currentPassword) {
      setPasswordError("New password must be different from current password.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    try {
      setChangingPassword(true);

      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      const result = (await response.json()) as ApiActionResponse;
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to change password.");
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMessage(
        result.message ||
          "Password updated successfully. All other sessions have been signed out.",
      );
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : "Failed to change password.",
      );
    } finally {
      setChangingPassword(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center gap-2.5 text-sm text-slate-500">
        <Loader2 size={20} className="animate-spin" />
        Loading account details...
      </div>
    );
  }

  if (loadError || !profile) {
    return (
      <div
        role="alert"
        className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
      >
        <AlertCircle size={18} className="mt-0.5 shrink-0" />
        <span>{loadError || "Unable to load account details."}</span>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {!hideHeader && (
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Account &amp; Security
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your personal profile information and update your password.
          </p>
        </div>
      )}

      {/* Account Overview + Profile Form */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <UserIcon size={20} />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Profile Information
              </h3>
              <p className="text-xs text-slate-500">
                Your identity across the monitoring workspace
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold uppercase ${
                profile.role === "admin"
                  ? "bg-blue-50 text-blue-700"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              <Shield size={12} />
              {profile.role}
            </span>
            <span className="inline-flex items-center rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
              {profile.isActive ? "Active" : "Disabled"}
            </span>
          </div>
        </div>

        <form onSubmit={handleProfileSubmit} className="mt-5 space-y-4">
          {profileError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
            >
              <AlertCircle size={17} className="mt-0.5 shrink-0" />
              <span>{profileError}</span>
            </div>
          )}

          {profileMessage && (
            <div className="flex items-start gap-2.5 rounded-xl border border-green-200 bg-green-50 px-3.5 py-3 text-sm text-green-700">
              <CheckCircle2 size={17} className="mt-0.5 shrink-0" />
              <span>{profileMessage}</span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-name"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Full name
              </label>
              <input
                id="profile-name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="profile-email"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Email address
              </label>
              <div className="relative">
                <Mail
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="profile-email"
                  type="email"
                  readOnly
                  disabled
                  value={profile.email}
                  className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm text-slate-500"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={savingProfile || name.trim() === profile.name}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {savingProfile ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save size={16} />
                  Save Changes
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Change Password Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <KeyRound size={20} />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Change Password
              </h3>
              <p className="text-xs text-slate-500">
                Updating your password automatically signs out all other active
                devices.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowPasswords((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
          >
            {showPasswords ? <EyeOff size={14} /> : <Eye size={14} />}
            {showPasswords ? "Hide" : "Show"}
          </button>
        </div>

        <form onSubmit={handlePasswordSubmit} className="mt-5 space-y-4">
          {passwordError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
            >
              <AlertCircle size={17} className="mt-0.5 shrink-0" />
              <span>{passwordError}</span>
            </div>
          )}

          {passwordMessage && (
            <div className="flex items-start gap-2.5 rounded-xl border border-green-200 bg-green-50 px-3.5 py-3 text-sm text-green-700">
              <CheckCircle2 size={17} className="mt-0.5 shrink-0" />
              <span>{passwordMessage}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="current-password"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Current password
            </label>
            <input
              id="current-password"
              type={showPasswords ? "text" : "password"}
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="new-password"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                New password
              </label>
              <input
                id="new-password"
                type={showPasswords ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={128}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="confirm-new-password"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Confirm new password
              </label>
              <input
                id="confirm-new-password"
                type={showPasswords ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={128}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={changingPassword}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {changingPassword ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Updating password...
                </>
              ) : (
                <>
                  <KeyRound size={16} />
                  Update Password
                </>
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
