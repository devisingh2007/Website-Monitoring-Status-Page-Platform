"use client";

import { useState } from "react";
import { Loader2, X } from "lucide-react";
import Modal from "@/components/ui/Modal";

interface CreateUserModalProps {
  onClose: () => void;
  onSuccess: (message: string) => void;
}

/**
 * Lazy-loaded modal for creating a new client or admin account.
 */
export default function CreateUserModal({
  onClose,
  onSuccess,
}: CreateUserModalProps) {
  const [createName, setCreateName] = useState("");
  const [createEmail, setCreateEmail] = useState("");
  const [createPassword, setCreatePassword] = useState("");
  const [createRole, setCreateRole] = useState<"client" | "admin">("client");
  const [createActive, setCreateActive] = useState(true);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateError("");

    try {
      setCreating(true);
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: createName.trim(),
          email: createEmail.trim(),
          password: createPassword,
          role: createRole,
          isActive: createActive,
        }),
      });

      const result = (await response.json()) as {
        success: boolean;
        message?: string;
      };
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to create user.");
      }

      onSuccess("User account created successfully.");
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : "Failed to create user.",
      );
    } finally {
      setCreating(false);
    }
  }

  return (
    <Modal
      onClose={onClose}
      titleId="create-user-modal-title"
      closeDisabled={creating}
    >
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <h3
          id="create-user-modal-title"
          className="text-base font-bold text-slate-900"
        >
          Create User Account
        </h3>
        <button
          type="button"
          aria-label="Close modal"
          disabled={creating}
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-50"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
        {createError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
          >
            {createError}
          </div>
        )}

        <div>
          <label
            htmlFor="create-user-name"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Full name
          </label>
          <input
            id="create-user-name"
            type="text"
            required
            minLength={2}
            maxLength={80}
            value={createName}
            onChange={(e) => setCreateName(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
          />
        </div>

        <div>
          <label
            htmlFor="create-user-email"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Email address
          </label>
          <input
            id="create-user-email"
            type="email"
            required
            value={createEmail}
            onChange={(e) => setCreateEmail(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
          />
        </div>

        <div>
          <label
            htmlFor="create-user-password"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Temporary password (min 8 chars)
          </label>
          <input
            id="create-user-password"
            type="password"
            required
            minLength={8}
            maxLength={128}
            value={createPassword}
            onChange={(e) => setCreatePassword(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="create-user-role"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Role
            </label>
            <select
              id="create-user-role"
              value={createRole}
              onChange={(e) =>
                setCreateRole(e.target.value as "client" | "admin")
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
            >
              <option value="client">Client</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          <label className="flex items-center gap-2 pt-5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={createActive}
              onChange={(e) => setCreateActive(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            Active immediately
          </label>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={creating}
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {creating && (
              <Loader2
                size={15}
                className="animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
            )}
            Create
          </button>
        </div>
      </form>
    </Modal>
  );
}
