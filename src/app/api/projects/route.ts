import mongoose from "mongoose";
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import {
  CACHE_TAGS,
  revalidateCacheTags,
  userProjectsTag,
} from "@/lib/cache-tags";
import connectDB from "@/lib/db";
import { requireAuth } from "@/lib/auth/guards";
import { enforceMutationRateLimit } from "@/lib/auth/rate-limit";
import {
  isDuplicateKeyError,
  parseJsonRequest,
} from "@/lib/auth/route-helpers";
import { getProjectsList } from "@/lib/queries/projects";
import { enforceSameOrigin } from "@/lib/security/same-origin";
import Project from "@/models/Project";

export async function GET(request: Request) {
  try {
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    const { searchParams } = new URL(request.url);
    const result = await getProjectsList(auth.user, {
      page: Number(searchParams.get("page") || 1),
      limit: Number(searchParams.get("limit") || 12),
      search: searchParams.get("search"),
    });

    return NextResponse.json(
      {
        success: true,
        count: result.data.length,
        pagination: result.pagination,
        data: result.data,
      },
      { status: 200 },
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("Get projects Error", error);

    return NextResponse.json(
      {
        success: false,
        message: "failed to load projects",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const csrfError = enforceSameOrigin(request);
    if (csrfError) {
      return csrfError;
    }

    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    const rateLimitError = await enforceMutationRateLimit({
      scope: "projects-create",
      identifier: auth.user.id,
      limit: 30,
      windowMs: 60_000,
    });
    if (rateLimitError) {
      return rateLimitError;
    }

    const bodyResult = await parseJsonRequest(request);
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    if (
      !bodyResult.data ||
      typeof bodyResult.data !== "object" ||
      Array.isArray(bodyResult.data)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid request body" },
        { status: 400 },
      );
    }

    const { name, description, slug } = bodyResult.data as Record<
      string,
      unknown
    >;

    const trimmedName = typeof name === "string" ? name.trim() : "";
    const normalizedSlug =
      typeof slug === "string" ? slug.trim().toLowerCase() : "";
    const trimmedDescription =
      typeof description === "string" ? description.trim() : "";

    if (!trimmedName || !normalizedSlug) {
      return NextResponse.json(
        {
          success: false,
          message: "Project name and slug are required",
        },
        { status: 400 },
      );
    }

    await connectDB();

    const project = await Project.create({
      userId: auth.user.id,
      name: trimmedName,
      description: trimmedDescription,
      slug: normalizedSlug,
    });

    revalidateCacheTags([
      CACHE_TAGS.projects,
      userProjectsTag(auth.user.id),
      CACHE_TAGS.analytics,
      CACHE_TAGS.adminOverview,
    ]);

    return NextResponse.json(
      {
        success: true,
        message: "Project created successfully",
        data: project,
      },
      { status: 201 },
    );
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return NextResponse.json(
        {
          success: false,
          message: "Project with this slug already exist",
        },
        { status: 409 },
      );
    }

    if (error instanceof mongoose.Error.ValidationError) {
      return NextResponse.json(
        {
          success: false,
          message: error.message,
        },
        { status: 400 },
      );
    }

    console.error("POST Project Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to create project",
      },
      { status: 500 },
    );
  }
}
