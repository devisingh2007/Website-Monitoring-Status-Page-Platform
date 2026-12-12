"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ExternalLink,
  FolderKanban,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import type {
  Project,
  ProjectsApiResponse,
  ProjectsPagination,
} from "@/types/project";

const PROJECT_DATE_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

interface ProjectsListClientProps {
  initialProjects: Project[];
  initialPagination?: ProjectsPagination;
  initialSearch?: string;
  hideHeader?: boolean;
}

export default function ProjectsListClient({
  initialProjects,
  initialPagination,
  initialSearch = "",
  hideHeader = false,
}: ProjectsListClientProps) {
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [pagination, setPagination] = useState<ProjectsPagination>(
    initialPagination ?? {
      page: 1,
      limit: 12,
      total: initialProjects.length,
      totalPages: 1,
      hasNextPage: false,
      hasPrevPage: false,
    },
  );
  const [search, setSearch] = useState(initialSearch);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  async function fetchProjectsPage(targetPage = pagination.page, searchTerm = search) {
    try {
      setRefreshing(true);
      setError("");

      const params = new URLSearchParams();
      params.set("page", String(targetPage));
      params.set("limit", String(pagination.limit));
      if (searchTerm.trim()) {
        params.set("search", searchTerm.trim());
      }

      const response = await fetch(`/api/projects?${params.toString()}`, {
        cache: "no-store",
      });

      const result: ProjectsApiResponse = await response.json();

      if (!response.ok || !result.success) {
        throw new Error("Unable to fetch projects");
      }

      setProjects(result.data);
      if (result.pagination) {
        setPagination(result.pagination);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setRefreshing(false);
    }
  }

  async function handleRefresh() {
    await fetchProjectsPage(pagination.page, search);
  }

  const filteredProjects = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return projects;

    return projects.filter(
      (project) =>
        project.name.toLowerCase().includes(query) ||
        project.slug.toLowerCase().includes(query) ||
        (project.description ?? "").toLowerCase().includes(query),
    );
  }, [projects, search]);

  return (
    <div className="mx-auto max-w-7xl space-y-7">
      {/* Page Header */}
      {!hideHeader ? (
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium text-blue-600">
              WORKSPACE / PROJECTS
            </p>

            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
              Manage Projects
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Organize and manage your website and API monitoring projects.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={refreshing}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                aria-hidden="true"
                className={
                  refreshing ? "animate-spin motion-reduce:animate-none" : ""
                }
              />
              Refresh
            </button>

            <Link
              href="/projects/new"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold !text-white shadow-sm transition hover:bg-blue-700"
            >
              <Plus size={18} aria-hidden="true" />
              Create Project
            </Link>
          </div>
        </div>
      ) : (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              aria-hidden="true"
              className={
                refreshing ? "animate-spin motion-reduce:animate-none" : ""
              }
            />
            Refresh
          </button>
        </div>
      )}

      {/* Search and Project Count */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-md">
          <Search
            size={18}
            aria-hidden="true"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />

          <input
            type="search"
            aria-label="Search projects"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects..."
            className="w-full rounded-lg border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div className="text-sm text-slate-500">
          Showing{" "}
          <span className="font-semibold text-slate-900">
            {filteredProjects.length}
          </span>{" "}
          of{" "}
          <span className="font-semibold text-slate-900">
            {projects.length}
          </span>{" "}
          projects
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
          <p className="text-sm text-red-700">{error}</p>

          <button
            type="button"
            onClick={() => void handleRefresh()}
            className="inline-flex items-center gap-2 text-sm font-semibold text-red-700 hover:text-red-900"
          >
            <RefreshCw size={15} />
            Retry
          </button>
        </div>
      )}

      {/* Empty State or Grid */}
      {filteredProjects.length === 0 ? (
        <div className="flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-5 text-center">
          <div className="mb-4 rounded-full bg-blue-50 p-4 text-blue-600">
            <FolderKanban size={30} />
          </div>

          <h3 className="text-lg font-semibold text-slate-900">
            {search ? "No projects found" : "No projects yet"}
          </h3>

          <p className="mt-2 max-w-sm text-sm text-slate-500">
            {search
              ? "Try another search term."
              : "Create your first project to start monitoring websites and APIs."}
          </p>

          {!search && (
            <Link
              href="/projects/new"
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold !text-white hover:bg-blue-700"
            >
              <Plus size={17} />
              Create your first project
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredProjects.map((project) => (
            <article
              key={project._id}
              className="flex min-h-56 flex-col rounded-xl border border-slate-300 bg-white p-5 transition duration-200 hover:-translate-y-0.5 hover:border-blue-500 hover:shadow-md"
            >
              {/* Card Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="shrink-0 rounded-lg bg-blue-50 p-3 text-blue-600">
                    <FolderKanban size={22} />
                  </div>

                  <div className="min-w-0">
                    <h3 className="truncate font-semibold text-slate-900">
                      {project.name}
                    </h3>

                    <p className="mt-1 truncate text-xs text-slate-500">
                      {project.slug}
                    </p>
                  </div>
                </div>

                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                    project.isActive
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {project.isActive ? "Active" : "Inactive"}
                </span>
              </div>

              {/* Description */}
              <p className="mt-5 min-h-10 text-sm leading-5 text-slate-500">
                {project.description || "No description provided."}
              </p>

              {/* Footer */}
              <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <span className="text-xs text-slate-400">
                  Created{" "}
                  {PROJECT_DATE_FORMATTER.format(new Date(project.createdAt))}
                </span>

                <Link
                  href={`/projects/${project._id}`}
                  prefetch={false}
                  className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-blue-600 transition hover:text-blue-800"
                >
                  View details
                  <ExternalLink size={15} />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm text-slate-600 shadow-sm">
          <span>
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchProjectsPage(pagination.page - 1)}
              disabled={refreshing || !pagination.hasPrevPage}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => void fetchProjectsPage(pagination.page + 1)}
              disabled={refreshing || !pagination.hasNextPage}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
