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

async function ProjectsPageContent() {
  const user = await requirePageUser("client");
  const projects = await getProjectsList(user);

  return (
    <ViewTransition>
      <ProjectsListClient initialProjects={projects} hideHeader />
    </ViewTransition>
  );
}

export default function ProjectsPage() {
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
        <ProjectsPageContent />
      </Suspense>
    </div>
  );
}
