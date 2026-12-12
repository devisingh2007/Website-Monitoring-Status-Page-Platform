import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft, FolderKanban, Loader2 } from "lucide-react";

export const metadata: Metadata = {
  title: "Create Project",
  description: "Add a new project to your monitoring workspace.",
};
import NewProjectClient from "@/components/projects/NewProjectClient";
import { requirePageUser } from "@/lib/auth/guards";

async function NewProjectGate() {
  await requirePageUser("client");

  return <NewProjectClient />;
}

export default function CreateProjectPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div>
        <Link
          href="/projects"
          className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-blue-600"
        >
          <ArrowLeft size={17} />
          Back to Projects
        </Link>

        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
            <FolderKanban size={25} />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Create Project
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Add a new project to your monitoring workspace.
            </p>
          </div>
        </div>
      </div>

      <Suspense
        fallback={
          <div className="flex min-h-64 items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-500 shadow-sm">
            <Loader2 size={20} className="animate-spin" />
            Loading form...
          </div>
        }
      >
        <NewProjectGate />
      </Suspense>
    </div>
  );
}
