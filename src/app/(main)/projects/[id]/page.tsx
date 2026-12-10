import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import ProjectDetailsClient from "@/components/projects/ProjectDetailsClient";
import { requirePageUser } from "@/lib/auth/guards";
import { getProjectDetails } from "@/lib/queries/projects";

async function ProjectDetailsContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [user, { id }] = await Promise.all([
    requirePageUser("client"),
    params,
  ]);
  const result = await getProjectDetails(user, id);

  if (!result.ok) {
    return (
      <ProjectDetailsClient
        projectId={id}
        initialProject={null}
        initialMonitors={[]}
        initialStats={{ total: 0, operational: 0, down: 0, paused: 0 }}
        initialError={result.message}
      />
    );
  }

  return (
    <ProjectDetailsClient
      projectId={id}
      initialProject={result.data.project}
      initialMonitors={result.data.monitors}
      initialStats={result.data.stats}
    />
  );
}

export default function ProjectDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-64 items-center justify-center gap-3 text-slate-500">
          <Loader2 size={22} className="animate-spin" />
          Loading project details...
        </div>
      }
    >
      <ProjectDetailsContent params={params} />
    </Suspense>
  );
}
