import type { Metadata } from "next";
import { Suspense, ViewTransition } from "react";
import Link from "next/link";
import { Loader2, Plus } from "lucide-react";

export const metadata: Metadata = {
  title: "Projects",
  description: "Organize and manage your website and API monitoring projects.",
};
import ProjectsListClient from "@/components/projects/ProjectsListClient";
import { requirePageUser } from "@/lib/auth/guards";
import { getProjectsList } from "@/lib/queries/projects";

type ProjectsSearchParams = Promise<{
  page?: string | string[];
  limit?: string | string[];
  search?: string | string[];
}>;

function firstParam(value?: string | string[]): string | undefined {
  return typeof value === "string"
    ? value
    : Array.isArray(value)
      ? value[0]
      : undefined;
}

async function ProjectsPageContent({
  searchParams,
}: {
  searchParams: ProjectsSearchParams;
}) {
  const [user, resolvedSearchParams] = await Promise.all([
    requirePageUser("client"),
    searchParams,
  ]);
  const page = Number(firstParam(resolvedSearchParams.page) || 1);
  const limit = Number(firstParam(resolvedSearchParams.limit) || 12);
  const search = firstParam(resolvedSearchParams.search) || "";

  const result = await getProjectsList(user, { page, limit, search });

  return (
    <ViewTransition>
      <ProjectsListClient
        initialProjects={result.data}
        initialPagination={result.pagination}
        initialSearch={search}
        hideHeader
      />
    </ViewTransition>
  );
}

export default function ProjectsPage({
  searchParams,
}: {
  searchParams: ProjectsSearchParams;
}) {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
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

        <Link
          href="/projects/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold !text-white shadow-sm transition hover:bg-blue-700"
        >
          <Plus size={18} />
          Create Project
        </Link>
      </header>

      <Suspense
        fallback={
          <div className="flex min-h-64 items-center justify-center gap-3 text-slate-500">
            <Loader2 size={22} className="animate-spin" />
            <span className="text-sm">Loading projects...</span>
          </div>
        }
      >
        <ProjectsPageContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
