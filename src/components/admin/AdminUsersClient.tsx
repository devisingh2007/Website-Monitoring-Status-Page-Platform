"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  ChevronLeft,
  ChevronRight,
  KeyRound,
  LogOut,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import AdminSearchBar from "@/components/admin/AdminSearchBar";
import { formatDate } from "@/lib/format";
import type { AdminUserRow } from "@/lib/queries/admin";

const CreateUserModal = dynamic(
  () => import("@/components/admin/modals/CreateUserModal"),
  { ssr: false },
);
const ResetPasswordModal = dynamic(
  () => import("@/components/admin/modals/ResetPasswordModal"),
  { ssr: false },
);
const DeleteUserModal = dynamic(
  () => import("@/components/admin/modals/DeleteUserModal"),
  { ssr: false },
);

type UserRoleFilter = "all" | "admin" | "client";
type UserStatusFilter = "all" | "active" | "disabled";

function formatUserDate(value: string | null): string {
  if (!value) {
    return "Never";
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return "Unknown";
  }

  return formatDate(parsed);
}

interface AdminUsersClientProps {
  currentUserId: string;
  initialUsers: AdminUserRow[];
  initialTotal: number;
  initialTotalPages: number;
  initialPage?: number;
  initialSearch?: string;
  initialRole?: UserRoleFilter;
  initialStatus?: UserStatusFilter;
  hideHeader?: boolean;
}

/**
 * Interactive client table for managing user accounts with lazy-loaded action modals.
 */
export default function AdminUsersClient({
  currentUserId,
  initialUsers,
  initialTotal,
  initialTotalPages,
  initialPage = 1,
  initialSearch = "",
  initialRole = "all",
  initialStatus = "all",
  hideHeader = false,
}: AdminUsersClientProps) {
  const [users, setUsers] = useState<AdminUserRow[]>(initialUsers);
  const [total, setTotal] = useState(initialTotal);
  const [totalPages, setTotalPages] = useState(Math.max(1, initialTotalPages));
  const [page, setPage] = useState(initialPage);
  const [appliedSearch, setAppliedSearch] = useState(initialSearch);
  const [roleFilter, setRoleFilter] = useState<UserRoleFilter>(initialRole);
  const [statusFilter, setStatusFilter] =
    useState<UserStatusFilter>(initialStatus);
  const [loading, setLoading] = useState(false);
  const [requestKey, setRequestKey] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<AdminUserRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminUserRow | null>(null);

  useEffect(() => {
    if (requestKey === 0) {
      return;
    }

    let active = true;
    const params = new URLSearchParams({
      page: String(page),
      limit: "15",
    });

    if (appliedSearch) {
      params.set("search", appliedSearch);
    }
    if (roleFilter !== "all") {
      params.set("role", roleFilter);
    }
    if (statusFilter !== "all") {
      params.set("status", statusFilter);
    }

    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams();
      if (page > 1) urlParams.set("page", String(page));
      if (appliedSearch) urlParams.set("search", appliedSearch);
      if (roleFilter !== "all") urlParams.set("role", roleFilter);
      if (statusFilter !== "all") urlParams.set("status", statusFilter);
      window.history.replaceState(
        null,
        "",
        urlParams.toString()
          ? `/admin/users?${urlParams.toString()}`
          : "/admin/users",
      );
    }

    fetch(`/api/admin/users?${params.toString()}`, { cache: "no-store" })
      .then(async (response) => {
        const result = (await response.json()) as {
          success: boolean;
          message?: string;
          data?: AdminUserRow[];
          pagination?: { total: number; totalPages: number };
        };

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Failed to load users.");
        }

        if (active) {
          setUsers(result.data ?? []);
          setTotal(result.pagination?.total ?? 0);
          setTotalPages(Math.max(1, result.pagination?.totalPages ?? 1));
          setError("");
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load users.",
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [appliedSearch, roleFilter, statusFilter, page, requestKey]);

  function triggerReload() {
    setLoading(true);
    setRequestKey((current) => current + 1);
  }

  function handleSearchSubmit(trimmedQuery: string) {
    setAppliedSearch(trimmedQuery);
    setPage(1);
    triggerReload();
  }

  function handleRoleFilterChange(nextRole: UserRoleFilter) {
    setRoleFilter(nextRole);
    setPage(1);
    triggerReload();
  }

  function handleStatusFilterChange(nextStatus: UserStatusFilter) {
    setStatusFilter(nextStatus);
    setPage(1);
    triggerReload();
  }

  function handlePageChange(nextPage: number) {
    if (nextPage < 1 || nextPage > totalPages || nextPage === page) {
      return;
    }
    setPage(nextPage);
    triggerReload();
  }

  async function handleRoleChange(
    targetUser: AdminUserRow,
    nextRole: "admin" | "client",
  ) {
    setError("");
    setNotice("");
    setBusyId(targetUser.id);

    try {
      const response = await fetch(`/api/admin/users/${targetUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: nextRole }),
      });
      const result = (await response.json()) as {
        success: boolean;
        message?: string;
      };

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to update user role.");
      }

      setNotice(`Updated ${targetUser.email} role to ${nextRole}.`);
      triggerReload();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update user role.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleActive(targetUser: AdminUserRow) {
    setError("");
    setNotice("");
    setBusyId(targetUser.id);

    try {
      const nextActive = !targetUser.isActive;
      const response = await fetch(`/api/admin/users/${targetUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const result = (await response.json()) as {
        success: boolean;
        message?: string;
      };

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to update account status.");
      }

      setNotice(
        `${targetUser.email} ${nextActive ? "enabled" : "disabled"} successfully.`,
      );
      triggerReload();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update account status.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleForceLogout(targetUser: AdminUserRow) {
    setError("");
    setNotice("");
    setBusyId(targetUser.id);

    try {
      const response = await fetch(`/api/admin/users/${targetUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ forceLogout: true }),
      });
      const result = (await response.json()) as {
        success: boolean;
        message?: string;
      };

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to revoke sessions.");
      }

      setNotice(`Active sessions revoked for ${targetUser.email}.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to revoke sessions.",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {!hideHeader ? (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              User Accounts
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage platform roles, active status, password resets, and session
              revocation ({total} total).
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={triggerReload}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>

            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Plus size={16} />
              Create User
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-medium text-slate-500">
            {total} total accounts
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={triggerReload}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>

            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Plus size={16} />
              Create User
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <AdminSearchBar
          placeholder="Search users by name or email..."
          onSearchSubmit={handleSearchSubmit}
        />

        <select
          aria-label="Filter users by role"
          value={roleFilter}
          onChange={(e) =>
            handleRoleFilterChange(e.target.value as UserRoleFilter)
          }
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500"
        >
          <option value="all">All roles</option>
          <option value="admin">Admin</option>
          <option value="client">Client</option>
        </select>

        <select
          aria-label="Filter users by status"
          value={statusFilter}
          onChange={(e) =>
            handleStatusFilterChange(e.target.value as UserStatusFilter)
          }
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500"
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="disabled">Disabled</option>
        </select>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Account</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Usage</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Last Login</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    {loading
                      ? "Loading accounts..."
                      : "No accounts match your current filter."}
                  </td>
                </tr>
              ) : (
                users.map((row) => {
                  const isSelf = row.id === currentUserId;
                  const isBusy = busyId === row.id;

                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 align-top">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900">
                            {row.name}
                          </span>
                          {isSelf && (
                            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                              You
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500">
                          {row.email}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <select
                          aria-label={`Role for ${row.email}`}
                          disabled={isSelf || isBusy}
                          value={row.role}
                          onChange={(e) =>
                            handleRoleChange(
                              row,
                              e.target.value as "admin" | "client",
                            )
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 disabled:bg-slate-50 disabled:text-slate-400"
                        >
                          <option value="client">Client</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>

                      <td className="px-4 py-3.5 align-top text-xs text-slate-600">
                        <div>{row.projectCount} projects</div>
                        <div className="text-slate-400">
                          {row.monitorCount} monitors
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            row.isActive
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-red-100 text-red-800"
                          }`}
                        >
                          {row.isActive ? "Active" : "Disabled"}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 align-top text-xs text-slate-600">
                        <div>{formatUserDate(row.lastLoginAt)}</div>
                        <div className="text-slate-400">
                          Joined {formatUserDate(row.createdAt)}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right align-top">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={isSelf || isBusy}
                            onClick={() => handleToggleActive(row)}
                            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium disabled:opacity-50 ${
                              row.isActive
                                ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                            }`}
                          >
                            {row.isActive ? "Disable" : "Enable"}
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleForceLogout(row)}
                            title="Revoke active sessions"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                          >
                            <LogOut size={13} />
                            Force Logout
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setResetTarget(row)}
                            title="Reset password"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                          >
                            <KeyRound size={13} />
                            Reset Password
                          </button>

                          <button
                            type="button"
                            disabled={isSelf || isBusy}
                            onClick={() => setDeleteTarget(row)}
                            title="Delete account"
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
                          >
                            <Trash2 size={13} />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
          <span>
            Page {page} of {totalPages} · {total} accounts
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => handlePageChange(page - 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              <ChevronLeft size={14} />
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => handlePageChange(page + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              Next
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {createOpen && (
        <CreateUserModal
          onClose={() => setCreateOpen(false)}
          onSuccess={(message) => {
            setCreateOpen(false);
            setError("");
            setNotice(message);
            setPage(1);
            triggerReload();
          }}
        />
      )}

      {resetTarget && (
        <ResetPasswordModal
          targetUser={resetTarget}
          onClose={() => setResetTarget(null)}
          onSuccess={(message) => {
            setResetTarget(null);
            setError("");
            setNotice(message);
          }}
        />
      )}

      {deleteTarget && (
        <DeleteUserModal
          targetUser={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onSuccess={(message) => {
            setDeleteTarget(null);
            setError("");
            setNotice(message);
            triggerReload();
          }}
        />
      )}
    </div>
  );
}
