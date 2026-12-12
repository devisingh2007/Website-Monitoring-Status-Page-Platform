"use client";

import { useState } from "react";
import { Loader2, Shield, X } from "lucide-react";
import Modal from "@/components/ui/Modal";
import type { AdminUserRow } from "@/lib/queries/admin";

interface ResetPasswordModalProps {
  targetUser: AdminUserRow;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

/**
 * Lazy-loaded modal for resetting an account password and invalidating sessions.
 */
export default function ResetPasswordModal({
  targetUser,
  onClose,
  onSuccess,
}: ResetPasswordModalProps) {
  const [newPassword, setNewPassword] = useState("");
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResetError("");

    if (newPassword.length < 8) {
      setResetError("New password must be at least 8 characters.");
      return;
    }

    try {
      setResetting(true);
      const response = await fetch(`/api/admin/users/${targetUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword }),
      });

      const result = (await response.json()) as {
        success: boolean;
        message?: string;
      };
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to reset password.");
      }

      onSuccess(
        `Password updated for ${targetUser.email}. Existing sessions were signed out.`,
      );
    } catch (err) {
      setResetError(
        err instanceof Error ? err.message : "Failed to reset password.",
      );
    } finally {
      setResetting(false);
    }
  }

  return (
    <Modal
      onClose={onClose}
      titleId="reset-password-modal-title"
      closeDisabled={resetting}
    >
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <Shield size={17} className="text-blue-600" aria-hidden="true" />
          <h3
            id="reset-password-modal-title"
            className="text-base font-bold text-slate-900"
          >
            Reset Password
          </h3>
        </div>
        <button
          type="button"
          aria-label="Close modal"
          disabled={resetting}
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-50"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <p className="text-xs text-slate-500">
          Setting a new password for{" "}
          <span className="font-semibold text-slate-800">
            {targetUser.email}
          </span>{" "}
          will sign out all active sessions for this user.
        </p>

        {resetError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
          >
            {resetError}
          </div>
        )}

        <div>
          <label
            htmlFor="reset-user-password"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            New password (min 8 chars)
          </label>
          <input
            id="reset-user-password"
            type="password"
            required
            minLength={8}
            maxLength={128}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={resetting}
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={resetting}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {resetting && (
              <Loader2
                size={15}
                className="animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
            )}
            Update Password
          </button>
        </div>
      </form>
    </Modal>
  );
}
