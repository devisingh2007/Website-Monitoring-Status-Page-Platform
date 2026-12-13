"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import AdminSearchBar from "@/components/admin/AdminSearchBar";
import { formatDate } from "@/lib/format";
import type { AdminOwnerOption, AdminProjectRow } from "@/lib/queries/admin";

type ProjectStatusFilter = "all" | "active" | "inactive";

function formatProjectDate(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return "Unknown";
  }
  return formatDate(parsed);
}

interface AdminProjectsClientProps {
  initialProjects: AdminProjectRow[];
  initialOwners: AdminOwnerOption[];
  initialTotal: number;
  initialTotalPages: number;
  initialPage?: number;
  initialSearch?: string;
  initialOwner?: string;
  initialStatus?: ProjectStatusFilter;
}

/**
 * Interactive client table for managing global projects, owner assignments, and active state.
 */
export default function AdminProjectsClient({
  initialProjects,
  initialOwners,
  initialTotal,
  initialTotalPages,
  initialPage = 1,
  initialSearch = "",
  initialOwner = "all",
  initialStatus = "all",
}: AdminProjectsClientProps) {
  const [projects, setProjects] = useState<AdminProjectRow[]>(initialProjects);
  const [owners] = useState<AdminOwnerOption[]>(initialOwners);
  const [total, setTotal] = useState(initialTotal);
  const [totalPages, setTotalPages] = useState(Math.max(1, initialTotalPages));
  const [page, setPage] = useState(initialPage);
  const [appliedSearch, setAppliedSearch] = useState(initialSearch);
  const [ownerFilter, setOwnerFilter] = useState(initialOwner);
  const [statusFilter, setStatusFilter] =
    useState<ProjectStatusFilter>(initialStatus);
  const [loading, setLoading] = useState(false);
  const [requestKey, setRequestKey] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (requestKey === 0) {
      return;
    }

    let active = true;
    const params = new URLSearchParams({
      page: String(page),
      limit: "15",
      includeOwners: "false",
    });

    if (appliedSearch) {
      params.set("search", appliedSearch);
    }
    if (ownerFilter !== "all") {
      params.set("owner", ownerFilter);
    }
    if (statusFilter !== "all") {
      params.set("status", statusFilter);
    }

    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams();
      if (page > 1) urlParams.set("page", String(page));
      if (appliedSearch) urlParams.set("search", appliedSearch);
      if (ownerFilter !== "all") urlParams.set("owner", ownerFilter);
      if (statusFilter !== "all") urlParams.set("status", statusFilter);
      window.history.replaceState(
        null,
        "",
        urlParams.toString()
          ? `/admin/projects?${urlParams.toString()}`
          : "/admin/projects",
      );
    }

    fetch(`/api/admin/projects?${params.toString()}`, { cache: "no-store" })
      .then(async (response) => {
        const result = (await response.json()) as {
          success: boolean;
          message?: string;
          data?: AdminProjectRow[];
          pagination?: { total: number; totalPages: number };
        };

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Failed to load projects.");
        }

        if (active) {
          setProjects(result.data ?? []);
          setTotal(result.pagination?.total ?? 0);
          setTotalPages(Math.max(1, result.pagination?.totalPages ?? 1));
          setError("");
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load projects.",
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
  }, [appliedSearch, ownerFilter, statusFilter, page, requestKey]);

  function triggerReload() {
    setLoading(true);
    setRequestKey((current) => current + 1);
  }

  function handleSearchSubmit(trimmedQuery: string) {
    setAppliedSearch(trimmedQuery);
    setPage(1);
    triggerReload();
  }

  function handleOwnerFilterChange(nextOwner: string) {
    setOwnerFilter(nextOwner);
    setPage(1);
    triggerReload();
  }

  function handleStatusFilterChange(nextStatus: ProjectStatusFilter) {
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

  async function handleAssignOwner(
    project: AdminProjectRow,
    nextOwnerId: string,
  ) {
    setError("");
    setNotice("");
    setBusyId(project.id);

    try {
      const response = await fetch(`/api/admin/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: nextOwnerId ? nextOwnerId : null }),
      });
      const result = (await response.json()) as {
        success: boolean;
        message?: string;
      };

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to update project owner.");
      }

      setNotice(`Updated owner assignment for ${project.name}.`);
      triggerReload();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update project owner.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleActive(project: AdminProjectRow) {
    setError("");
    setNotice("");
    setBusyId(project.id);

    try {
      const nextActive = !project.isActive;
      const response = await fetch(`/api/admin/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const result = (await response.json()) as {
        success: boolean;
        message?: string;
      };

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to update project status.");
      }

      setNotice(
        `${project.name} marked ${nextActive ? "active" : "inactive"}.`,
      );
      triggerReload();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update project status.",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Global Projects
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Reassign project ownership, inspect monitor rollups, and toggle
            project availability ({total} total).
          </p>
        </div>

        <button
          type="button"
          onClick={triggerReload}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <AdminSearchBar
          placeholder="Search projects by name or slug..."
          onSearchSubmit={handleSearchSubmit}
        />

        <select
          aria-label="Filter projects by owner"
          value={ownerFilter}
          onChange={(e) => handleOwnerFilterChange(e.target.value)}
          className="max-w-56 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500"
        >
          <option value="all">All owners</option>
          <option value="unassigned">Unassigned only</option>
          {owners.map((owner) => (
            <option key={owner.id} value={owner.id}>
              {owner.name} ({owner.email})
            </option>
          ))}
        </select>

        <select
          aria-label="Filter projects by status"
          value={statusFilter}
          onChange={(e) =>
            handleStatusFilterChange(e.target.value as ProjectStatusFilter)
          }
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500"
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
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
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3">Owner</th>
                <th className="px-4 py-3">Monitors</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {projects.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    {loading
                      ? "Loading projects..."
                      : "No projects match your current filter."}
                  </td>
                </tr>
              ) : (
                projects.map((project) => {
                  const isBusy = busyId === project.id;
                  const currentOwnerId = project.owner?.id ?? "";
                  return (
                    <tr key={project.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 align-top">
                        <div className="font-semibold text-slate-900">
                          {project.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          /{project.slug}
                        </div>
                        {project.description && (
                          <p className="mt-1 line-clamp-1 max-w-xs text-xs text-slate-400">
                            {project.description}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <select
                          aria-label={`Assign owner for ${project.name}`}
                          disabled={isBusy}
                          value={currentOwnerId}
                          onChange={(e) =>
                            handleAssignOwner(project, e.target.value)
                          }
                          className="max-w-56 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-blue-500 disabled:opacity-60"
                        >
                          <option value="">Unassigned</option>
                          {owners.map((owner) => (
                            <option key={owner.id} value={owner.id}>
                              {owner.name} ({owner.email})
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="font-medium text-slate-800">
                          {project.monitors.total} total
                        </div>
                        <div className="text-xs text-slate-500">
                          {project.monitors.operational} up ·{" "}
                          {project.monitors.down} down ·{" "}
                          {project.monitors.paused} paused
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            project.isActive
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {project.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 align-top text-xs text-slate-600">
                        {formatProjectDate(project.createdAt)}
                      </td>

                      <td className="px-4 py-3.5 text-right align-top">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleActive(project)}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-medium disabled:opacity-60 ${
                            project.isActive
                              ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                              : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                          }`}
                        >
                          {project.isActive ? "Deactivate" : "Activate"}
                        </button>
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
            Page {page} of {totalPages} · {total} projects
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
    </div>
  );
}
