import type { Metadata } from "next";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import NewMonitorClient from "@/components/monitors/NewMonitorClient";

export const metadata: Metadata = {
  title: "Create Monitor",
  description: "Add a new website or API endpoint monitor.",
};
import { requirePageUser } from "@/lib/auth/guards";
import { getProjectsList, MAX_PROJECTS_LIMIT } from "@/lib/queries/projects";

type NewMonitorSearchParams = Promise<{ projectId?: string | string[] }>;

async function NewMonitorContent({
  searchParams,
}: {
  searchParams: NewMonitorSearchParams;
}) {
  const [user, resolvedSearchParams] = await Promise.all([
    requirePageUser("client"),
    searchParams,
  ]);
  const { data: projects } = await getProjectsList(user, {
    limit: MAX_PROJECTS_LIMIT,
  });
  const activeProjects = projects
    .filter((project) => project.isActive)
    .map((project) => ({
      _id: project._id,
      name: project.name,
      slug: project.slug,
      isActive: project.isActive,
    }));

  const rawProjectId = resolvedSearchParams.projectId;
  const selectedProjectId =
    typeof rawProjectId === "string"
      ? rawProjectId
      : Array.isArray(rawProjectId) && rawProjectId.length > 0
        ? rawProjectId[0]
        : "";

  return (
    <NewMonitorClient
      initialProjects={activeProjects}
      initialProjectId={selectedProjectId}
    />
  );
}

export default function NewMonitorPage({
  searchParams,
}: {
  searchParams: NewMonitorSearchParams;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-64 items-center justify-center gap-3 text-slate-500">
          <Loader2 size={22} className="animate-spin" />
          Loading form...
        </div>
      }
    >
      <NewMonitorContent searchParams={searchParams} />
    </Suspense>
  );
}
