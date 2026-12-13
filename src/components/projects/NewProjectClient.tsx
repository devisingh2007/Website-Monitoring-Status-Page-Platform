"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { Loader2, Save } from "lucide-react";
import {
  createProjectAction,
  type CreateProjectActionState,
} from "@/app/(main)/projects/actions";
import { normalizeProjectSlug } from "@/lib/validation/projects";

function CreateProjectSubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? (
        <>
          <Loader2 size={17} className="animate-spin" />
          Creating...
        </>
      ) : (
        <>
          <Save size={17} />
          Create Project
        </>
      )}
    </button>
  );
}

const INITIAL_STATE: CreateProjectActionState = { error: "" };

/**
 * Interactive client form for creating a new monitoring project via Server Action.
 */
export default function NewProjectClient() {
  const [state, formAction] = useActionState(
    createProjectAction,
    INITIAL_STATE,
  );

  const [name, setName] = useState(state.fields?.name ?? "");
  const [slug, setSlug] = useState(state.fields?.slug ?? "");
  const [description, setDescription] = useState(
    state.fields?.description ?? "",
  );
  const [slugEdited, setSlugEdited] = useState(false);

  function handleNameChange(value: string) {
    setName(value);

    if (!slugEdited) {
      setSlug(normalizeProjectSlug(value));
    }
  }

  return (
    <form
      action={formAction}
      className="space-y-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
    >
      {/* Project Name */}
      <div className="space-y-2">
        <label
          htmlFor="name"
          className="block text-sm font-semibold text-slate-700"
        >
          Project Name <span className="text-red-500">*</span>
        </label>

        <input
          id="name"
          name="name"
          type="text"
          value={name}
          onChange={(e) => handleNameChange(e.target.value)}
          placeholder="e.g. My Website Monitoring"
          minLength={2}
          maxLength={100}
          required
          className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />

        <p className="text-xs text-slate-400">
          Choose a recognizable name for your project.
        </p>
      </div>

      {/* Project Slug */}
      <div className="space-y-2">
        <label
          htmlFor="slug"
          className="block text-sm font-semibold text-slate-700"
        >
          Project Slug <span className="text-red-500">*</span>
        </label>

        <input
          id="slug"
          name="slug"
          type="text"
          value={slug}
          onChange={(e) => {
            setSlugEdited(true);
            setSlug(normalizeProjectSlug(e.target.value));
          }}
          placeholder="my-website-monitoring"
          required
          className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />

        <p className="text-xs text-slate-400">
          Automatically generated from project name. You can edit it.
        </p>
      </div>

      {/* Description */}
      <div className="space-y-2">
        <label
          htmlFor="description"
          className="block text-sm font-semibold text-slate-700"
        >
          Description
        </label>

        <textarea
          id="description"
          name="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe what this project monitors..."
          rows={4}
          maxLength={500}
          className="w-full resize-none rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />

        <p className="text-right text-xs text-slate-400">
          {description.length}/500 characters
        </p>
      </div>

      {/* Public Status Opt-in */}
      <label className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
        <input
          type="checkbox"
          name="publicStatusEnabled"
          className="h-4 w-4 accent-blue-600"
        />
        <span className="text-sm font-medium text-slate-700">
          Enable public read-only status page (
          <code>/status/{slug || "slug"}</code>)
        </span>
      </label>

      {/* Error */}
      {state.error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {state.error}
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-col-reverse justify-end gap-3 border-t border-slate-100 pt-5 sm:flex-row">
        <Link
          href="/projects"
          className="rounded-lg border border-slate-200 px-5 py-2.5 text-center text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
        >
          Cancel
        </Link>

        <CreateProjectSubmitButton />
      </div>
    </form>
  );
}
