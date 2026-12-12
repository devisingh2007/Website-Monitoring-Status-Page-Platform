"use server";

import mongoose from "mongoose";
import { redirect } from "next/navigation";
import { requirePageUser } from "@/lib/auth/guards";
import { isDuplicateKeyError } from "@/lib/auth/route-helpers";
import {
  CACHE_TAGS,
  updateCacheTags,
  userProjectsTag,
} from "@/lib/cache-tags";
import connectDB from "@/lib/db";
import Project from "@/models/Project";

export interface CreateProjectActionState {
  error: string;
  fields?: {
    name: string;
    slug: string;
    description: string;
  };
}

function normalizeSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Server Action that creates a project and performs blocking cache tag invalidation.
 */
export async function createProjectAction(
  _prevState: CreateProjectActionState,
  formData: FormData,
): Promise<CreateProjectActionState> {
  const user = await requirePageUser("client");

  const name = String(formData.get("name") ?? "").trim();
  const rawSlug = String(formData.get("slug") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const slug = normalizeSlug(rawSlug || name);

  const fields = { name, slug, description };

  if (name.length < 2 || name.length > 100) {
    return {
      error: "Project name must be between 2 and 100 characters.",
      fields,
    };
  }

  if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
    return {
      error: "Project slug must contain lowercase letters, numbers, or hyphens.",
      fields,
    };
  }

  if (description.length > 500) {
    return {
      error: "Description cannot exceed 500 characters.",
      fields,
    };
  }

  try {
    await connectDB();

    await Project.create({
      userId: user.id,
      name,
      description,
      slug,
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
    userProjectsTag(user.id),
    CACHE_TAGS.analytics,
    CACHE_TAGS.adminOverview,
  ]);

  redirect("/projects");
}
