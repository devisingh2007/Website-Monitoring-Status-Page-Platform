"use server";

import mongoose from "mongoose";
import { redirect } from "next/navigation";
import { requirePageUser } from "@/lib/auth/guards";
import { isDuplicateKeyError } from "@/lib/auth/route-helpers";
import { CACHE_TAGS, updateCacheTags, userProjectsTag } from "@/lib/cache-tags";
import connectDB from "@/lib/db";
import {
  createProjectSchema,
  normalizeProjectSlug,
} from "@/lib/validation/projects";
import Project from "@/models/Project";

export interface CreateProjectActionState {
  error: string;
  fields?: {
    name: string;
    slug: string;
    description: string;
  };
}

/**
 * Server Action that creates a project and performs blocking cache tag invalidation.
 */
export async function createProjectAction(
  _prevState: CreateProjectActionState,
  formData: FormData,
): Promise<CreateProjectActionState> {
  const user = await requirePageUser("client");

  const rawName = String(formData.get("name") ?? "").trim();
  const rawSlug = String(formData.get("slug") ?? "").trim();
  const rawDescription = String(formData.get("description") ?? "").trim();
  const rawPublicStatusEnabled = formData.get("publicStatusEnabled") === "on";
  const rawPublicStatusNoIndex = formData.get("publicStatusNoIndex") !== "off";
  const fallbackSlug = normalizeProjectSlug(rawSlug || rawName);

  const fields = {
    name: rawName,
    slug: fallbackSlug,
    description: rawDescription,
    publicStatusEnabled: rawPublicStatusEnabled,
    publicStatusNoIndex: rawPublicStatusNoIndex,
  };

  const parsed = createProjectSchema.safeParse(fields);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message || "Invalid project fields.",
      fields,
    };
  }

  const { name, slug, description, publicStatusEnabled, publicStatusNoIndex } =
    parsed.data;

  try {
    await connectDB();

    await Project.create({
      userId: user.id,
      name,
      description,
      slug,
      publicStatusEnabled,
      publicStatusNoIndex,
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return {
        error: "Project with this slug already exists.",
        fields,
      };
    }

    if (error instanceof mongoose.Error.ValidationError) {
      return {
        error: error.message,
        fields,
      };
    }

    console.error("createProjectAction Error:", error);
    return {
      error: "Failed to create project.",
      fields,
    };
  }

  updateCacheTags([
    CACHE_TAGS.projects,
    CACHE_TAGS.statusPages,
    userProjectsTag(user.id),
    CACHE_TAGS.analytics,
    CACHE_TAGS.adminOverview,
  ]);

  redirect("/projects");
}
