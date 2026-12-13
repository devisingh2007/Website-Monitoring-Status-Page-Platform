import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import {
  CACHE_TAGS,
  revalidateCacheTags,
  statusPageTag,
  userProjectsTag,
} from "@/lib/cache-tags";
import connectDB from "@/lib/db";
import { requireAuth } from "@/lib/auth/guards";
import {
  isDuplicateKeyError,
  parseJsonRequest,
} from "@/lib/auth/route-helpers";
import { canAccessProject } from "@/lib/auth/scoping";
import { enforceMutationRateLimit } from "@/lib/auth/rate-limit";
import { getProjectDetails } from "@/lib/queries/projects";
import { enforceSameOrigin } from "@/lib/security/same-origin";
import { updateProjectSchema } from "@/lib/validation/projects";
import Monitor from "@/models/Monitor";
import Project from "@/models/Project";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    const { id } = await params;
    const result = await getProjectDetails(auth.user, id);

    if (!result.ok) {
      return NextResponse.json(
        {
          success: false,
          message: result.message,
        },
        { status: result.status },
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Project details fetched successfully",
        data: result.data,
      },
      { status: 200 },
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("GET Project Details Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch project details",
      },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  try {
    const csrfError = enforceSameOrigin(request, {
      requireJsonContentType: false,
    });
    if (csrfError) {
      return csrfError;
    }

    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    const rateLimitError = await enforceMutationRateLimit({
      scope: "projects-delete",
      identifier: auth.user.id,
      limit: 30,
      windowMs: 60_000,
    });
    if (rateLimitError) {
      return rateLimitError;
    }

    await connectDB();
    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid project ID" },
        { status: 400 },
      );
    }

    const project = await Project.findById(id);

    if (!project) {
      return NextResponse.json(
        { success: false, message: "Project not found" },
        { status: 404 },
      );
    }

    if (!canAccessProject(auth.user, project)) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Forbidden: You do not have permission to delete this project",
        },
        { status: 403 },
      );
    }

    const monitorCount = await Monitor.countDocuments({
      projectId: id,
    });

    if (monitorCount > 0) {
      return NextResponse.json(
        {
          success: false,
          message: `This project has ${monitorCount} monitor(s). Remove or reassign them before deleting the project.`,
          monitorCount,
        },
        { status: 409 },
      );
    }

    await Project.findByIdAndDelete(id);

    revalidateCacheTags([
      CACHE_TAGS.projects,
      ...(project.userId ? [userProjectsTag(project.userId.toString())] : []),
      CACHE_TAGS.analytics,
      CACHE_TAGS.adminOverview,
    ]);

    return NextResponse.json(
      {
        success: true,
        message: "Project deleted successfully",
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("DELETE PROJECT ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Failed to delete project" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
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
      scope: "projects-update",
      identifier: auth.user.id,
      limit: 60,
      windowMs: 60_000,
    });
    if (rateLimitError) {
      return rateLimitError;
    }

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid project id",
        },
        { status: 400 },
      );
    }

    const bodyResult = await parseJsonRequest(request);
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const parsed = updateProjectSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Invalid request body",
        },
        { status: 400 },
      );
    }

    await connectDB();

    const project = await Project.findById(id);

    if (!project) {
      return NextResponse.json(
        { success: false, message: "Project not found" },
        { status: 404 },
      );
    }

    if (!canAccessProject(auth.user, project)) {
      return NextResponse.json(
        {
          success: false,
          message: "Forbidden: You do not have permission to edit this project",
        },
        { status: 403 },
      );
    }

    const previousSlug = project.slug;
    if (parsed.data.name !== undefined) project.set("name", parsed.data.name);
    if (parsed.data.description !== undefined) {
      project.set("description", parsed.data.description);
    }
    if (parsed.data.slug !== undefined) project.set("slug", parsed.data.slug);
    if (parsed.data.isActive !== undefined) {
      project.set("isActive", parsed.data.isActive);
    }
    if (parsed.data.publicStatusEnabled !== undefined) {
      project.set("publicStatusEnabled", parsed.data.publicStatusEnabled);
    }
    if (parsed.data.publicStatusNoIndex !== undefined) {
      project.set("publicStatusNoIndex", parsed.data.publicStatusNoIndex);
    }

    await project.save();

    revalidateCacheTags([
      CACHE_TAGS.projects,
      CACHE_TAGS.statusPages,
      statusPageTag(previousSlug),
      statusPageTag(project.slug),
      ...(project.userId ? [userProjectsTag(project.userId.toString())] : []),
      CACHE_TAGS.analytics,
      CACHE_TAGS.adminOverview,
    ]);

    return NextResponse.json(
      { success: true, message: "Project updated successfully", data: project },
      { status: 200 },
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

    console.error("PATCH Project Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update project",
      },
      { status: 500 },
    );
  }
}
