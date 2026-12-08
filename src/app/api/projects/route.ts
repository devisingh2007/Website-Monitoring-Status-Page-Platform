import mongoose from "mongoose";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import { requireAuth } from "@/lib/auth/guards";
import {
  isDuplicateKeyError,
  parseJsonRequest,
} from "@/lib/auth/route-helpers";
import { getProjectScopeFilter } from "@/lib/auth/scoping";
import { Project } from "@/models";

export async function GET() {
  try {
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    await connectDB();

    const projects = await Project.find(getProjectScopeFilter(auth.user))
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json(
      {
        success: true,
        count: projects.length,
        data: projects,
      },
      { status: 200 },
    );
  } catch (error) {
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
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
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

    const existingProject = await Project.findOne({ slug: normalizedSlug })
      .select("_id")
      .lean();

    if (existingProject) {
      return NextResponse.json(
        {
          success: false,
          message: "Project with this slug already exist",
        },
        { status: 409 },
      );
    }

    const project = await Project.create({
      userId: auth.user.id,
      name: trimmedName,
      description: trimmedDescription,
      slug: normalizedSlug,
    });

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
