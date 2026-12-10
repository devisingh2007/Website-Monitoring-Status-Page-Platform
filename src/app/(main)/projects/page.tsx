import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import ProjectsListClient from "@/components/projects/ProjectsListClient";
import { requirePageUser } from "@/lib/auth/guards";
import { getProjectsList } from "@/lib/queries/projects";

async function ProjectsPageContent() {
  const user = await requirePageUser("client");
  const projects = await getProjectsList(user);

  return <ProjectsListClient initialProjects={projects} />;
}

export default function ProjectsPage() {
  return (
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
  );
}
