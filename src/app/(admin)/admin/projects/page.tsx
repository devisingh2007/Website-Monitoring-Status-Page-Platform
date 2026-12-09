"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  FolderKanban,
  Loader2,
  RefreshCw,
  Search,
} from "lucide-react";

interface OwnerOption {
  id: string;
  name: string;
  email: string;
  role: "admin" | "client";
  isActive: boolean;
}

interface AdminProjectRow {
  id: string;
  name: string;
  description: string;
  slug: string;
  isActive: boolean;
  createdAt: string;
  owner: OwnerOption | null;
  monitors: {
    total: number;
    operational: number;
    down: number;
    paused: number;
  };
}

interface AdminProjectsApiResponse {
  success: boolean;
  message?: string;
  pagination?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  owners?: OwnerOption[];
  data?: AdminProjectRow[];
}

interface PatchProjectResponse {
  success: boolean;
  message?: string;
}

export default function AdminProjectsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-64 items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 size={18} className="animate-spin" />
          Loading projects...
        </div>
      }
    >
      <AdminProjectsContent />
    </Suspense>
  );
}

function AdminProjectsContent() {
  const searchParams = useSearchParams();

  const [projects, setProjects] = useState<AdminProjectRow[]>([]);
  const [owners, setOwners] = useState<OwnerOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [ownerFilter, setOwnerFilter] = useState(
    () => searchParams.get("owner") || "all",
  );
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);

  const [busyProjectId, setBusyProjectId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let isCurrent = true;

    const params = new URLSearchParams({
      page: String(page),
      limit: "15",
      owner: ownerFilter,
      status: statusFilter,
    });
    if (appliedSearch) {
      params.set("search", appliedSearch);
    }

    fetch(`/api/admin/projects?${params.toString()}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (res) => {
        const result = (await res.json()) as AdminProjectsApiResponse;
        if (!res.ok || !result.success || !result.data || !result.pagination) {
          throw new Error(result.message || "Failed to load projects.");
        }
        return result;
      })
      .then((result) => {
        if (isCurrent && result.data && result.pagination) {
          setProjects(result.data);
          setOwners(result.owners ?? []);
          setTotal(result.pagination.total);
          setTotalPages(Math.max(1, result.pagination.totalPages));
          setError("");
        }
      })
      .catch((err) => {
        if (isCurrent && err instanceof Error && err.name !== "AbortError") {
          setError(err.message);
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
  }, [page, ownerFilter, statusFilter, appliedSearch, refreshKey]);

  function reloadProjects() {
    setLoading(true);
    setRefreshKey((prev) => prev + 1);
  }

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setPage(1);
    setAppliedSearch(searchInput.trim());
  }

  async function updateProject(
    projectId: string,
    payload: { userId?: string | null; isActive?: boolean },
    successMessage: string,
  ) {
    setError("");
    setNotice("");

    try {
      setBusyProjectId(projectId);

      const response = await fetch(`/api/admin/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = (await response.json()) as PatchProjectResponse;
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to update project.");
      }

      setNotice(successMessage);
      reloadProjects();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update project.",
      );
    } finally {
      setBusyProjectId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">All Projects</h2>
          <p className="mt-1 text-sm text-slate-500">
            View all client projects and assign owners to unassigned legacy
            projects.
          </p>
        </div>

        <button
          type="button"
          onClick={reloadProjects}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <form
          onSubmit={handleSearchSubmit}
          className="flex min-w-60 flex-1 items-center gap-2"
        >
          <div className="relative flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by project name or slug..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-blue-500"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Search
          </button>
        </form>

        <select
          aria-label="Filter by owner"
          value={ownerFilter}
          onChange={(e) => {
            setLoading(true);
            setPage(1);
            setOwnerFilter(e.target.value);
          }}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-500"
        >
          <option value="all">All Owners</option>
          <option value="unassigned">Unassigned Only</option>
          {owners.map((owner) => (
            <option key={owner.id} value={owner.id}>
              {owner.name} ({owner.role})
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => {
            setLoading(true);
            setPage(1);
            setStatusFilter(e.target.value as "all" | "active" | "inactive");
          }}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-500"
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {/* Alerts */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Projects Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3.5">Project</th>
                <th className="px-4 py-3.5">Assigned Owner</th>
                <th className="px-4 py-3.5">Monitors</th>
                <th className="px-4 py-3.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && projects.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-12 text-center text-slate-500">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 size={18} className="animate-spin" />
                      Loading projects...
                    </span>
                  </td>
                </tr>
              ) : projects.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-12 text-center text-slate-500">
                    No projects matched your filters.
                  </td>
                </tr>
              ) : (
                projects.map((project) => {
                  const isBusy = busyProjectId === project.id;

                  return (
                    <tr key={project.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        <div className="flex items-start gap-2.5">
                          <span className="mt-0.5 rounded-lg bg-slate-100 p-1.5 text-slate-600">
                            <FolderKanban size={15} />
                          </span>
                          <div>
                            <p className="font-semibold text-slate-900">
                              {project.name}
                            </p>
                            <p className="text-xs text-slate-500">
                              /{project.slug}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <select
                          aria-label={`Owner for ${project.name}`}
                          disabled={isBusy}
                          value={project.owner?.id ?? ""}
                          onChange={(e) => {
                            const nextUserId = e.target.value || null;
                            void updateProject(
                              project.id,
                              { userId: nextUserId },
                              nextUserId
                                ? `Updated owner for "${project.name}".`
                                : `Unassigned "${project.name}".`,
                            );
                          }}
                          className={`max-w-64 rounded-xl border px-3 py-1.5 text-xs font-medium outline-none focus:border-blue-500 disabled:opacity-60 ${
                            project.owner
                              ? "border-slate-200 bg-white text-slate-700"
                              : "border-amber-300 bg-amber-50 text-amber-900"
                          }`}
                        >
                          <option value="">Unassigned (Legacy)</option>
                          {owners.map((owner) => (
                            <option key={owner.id} value={owner.id}>
                              {owner.name} ({owner.email})
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        <p className="font-medium text-slate-800">
                          {project.monitors.total} total
                        </p>
                        <p className="text-slate-500">
                          {project.monitors.operational} up ·{" "}
                          {project.monitors.down} down ·{" "}
                          {project.monitors.paused} paused
                        </p>
                      </td>

                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void updateProject(
                              project.id,
                              { isActive: !project.isActive },
                              `Project "${project.name}" marked ${
                                project.isActive ? "inactive" : "active"
                              }.`,
                            )
                          }
                          className={`rounded-full px-3 py-1 text-xs font-semibold transition disabled:opacity-60 ${
                            project.isActive
                              ? "bg-green-50 text-green-700 hover:bg-green-100"
                              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                          }`}
                        >
                          {project.isActive ? "Active" : "Inactive"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
          <span>
            Total {total} project(s) · Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => {
                setLoading(true);
                setPage((p) => Math.max(1, p - 1));
              }}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => {
                setLoading(true);
                setPage((p) => p + 1);
              }}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
