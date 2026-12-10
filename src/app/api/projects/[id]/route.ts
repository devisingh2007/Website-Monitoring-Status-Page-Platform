import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import { requireAuth } from "@/lib/auth/guards";
import {
  isDuplicateKeyError,
  parseJsonRequest,
} from "@/lib/auth/route-helpers";
import { canAccessProject } from "@/lib/auth/scoping";
import { Monitor, Project } from "@/models";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    await connectDB();

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid project ID",
        },
        { status: 400 },
      );
    }

    const project = await Project.findById(id).lean();

    if (!project) {
      return NextResponse.json(
        {
          success: false,
          message: "Project not found",
        },
        { status: 404 },
      );
    }

    if (!canAccessProject(auth.user, project)) {
      return NextResponse.json(
        {
          success: false,
          message: "Forbidden: You do not have access to this project",
        },
        { status: 403 },
      );
    }

    const monitors = await Monitor.find({
      projectId: id,
    })
      .select(
        "projectId name url type interval timeout expectedStatusCodes status enabled failureCount nextCheckAt lastCheckedAt lastResponseTime createdAt updatedAt",
      )
      .sort({ createdAt: -1 })
      .lean();

    let operational = 0;
    let down = 0;
    let paused = 0;
    for (const monitor of monitors) {
      if (monitor.status === "operational") operational += 1;
      else if (monitor.status === "down") down += 1;
      else if (monitor.status === "paused") paused += 1;
    }

    const stats = {
      total: monitors.length,
      operational,
      down,
      paused,
    };

    return NextResponse.json(
      {
        success: true,
        message: "Project details fetched successfully",
        data: {
          project,
          monitors,
          stats,
        },
      },
      { status: 200 },
    );
  } catch (error) {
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

export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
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
          message: "Forbidden: You do not have permission to delete this project",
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
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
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

    await connectDB();

    const body = bodyResult.data as Record<string, unknown>;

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

    const allowedFields = ["name", "description", "slug", "isActive"] as const;

    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(body, field)) {
        project.set(field, body[field]);
      }
    }

    await project.save();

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
