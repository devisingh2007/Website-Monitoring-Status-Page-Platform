"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import Modal from "@/components/ui/Modal";
import type { AdminUserRow } from "@/lib/queries/admin";

interface DeleteUserModalProps {
  targetUser: AdminUserRow;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

/**
 * Lazy-loaded confirmation dialog for deleting a user account.
 */
export default function DeleteUserModal({
  targetUser,
  onClose,
  onSuccess,
}: DeleteUserModalProps) {
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  async function handleDelete() {
    setDeleteError("");

    try {
      setDeleting(true);
      const response = await fetch(`/api/admin/users/${targetUser.id}`, {
        method: "DELETE",
      });

      const result = (await response.json()) as {
        success: boolean;
        message?: string;
      };
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to delete user.");
      }

      onSuccess(`Deleted user account ${targetUser.email}.`);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Failed to delete user.",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Modal
      onClose={onClose}
      titleId="delete-user-modal-title"
      closeDisabled={deleting}
    >
      <h3
        id="delete-user-modal-title"
        className="text-base font-bold text-slate-900"
      >
        Delete User Account
      </h3>
      <p className="mt-2 text-sm text-slate-600">
        Are you sure you want to delete{" "}
        <span className="font-semibold text-slate-900">
          {targetUser.email}
        </span>
        ? Users who still own projects must have their projects reassigned
        first.
      </p>

      {deleteError && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          {deleteError}
        </div>
      )}

      <div className="mt-5 flex justify-end gap-2">
        <button
          type="button"
          disabled={deleting}
          onClick={onClose}
          className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={deleting}
          onClick={() => void handleDelete()}
          className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
        >
          {deleting && (
            <Loader2
              size={15}
              className="animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
          )}
          Delete User
        </button>
      </div>
    </Modal>
  );
}
