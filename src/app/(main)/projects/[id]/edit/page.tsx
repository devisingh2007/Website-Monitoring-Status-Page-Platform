import { Suspense } from "react";
import EditProjectClient from "@/components/projects/EditProjectClient";
import { requirePageUser } from "@/lib/auth/guards";
import { getProjectDetails } from "@/lib/queries/projects";

async function EditProjectContent({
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
      <EditProjectClient
        projectId={id}
        initialProject={null}
        initialError={result.message}
      />
    );
  }

  return (
    <EditProjectClient
      projectId={id}
      initialProject={result.data.project}
    />
  );
}

export default function EditProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-64 items-center justify-center text-slate-500">
          Loading project...
        </div>
      }
    >
      <EditProjectContent params={params} />
    </Suspense>
  );
}
