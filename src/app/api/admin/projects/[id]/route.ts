import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { z } from "zod";
import { CACHE_TAGS, revalidateCacheTags } from "@/lib/cache-tags";
import connectDB from "@/lib/db";
import { requireAdmin } from "@/lib/auth/guards";
import { enforceMutationRateLimit } from "@/lib/auth/rate-limit";
import { parseJsonRequest } from "@/lib/auth/route-helpers";
import { enforceSameOrigin } from "@/lib/security/same-origin";
import Project from "@/models/Project";
import User from "@/models/User";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, max-age=0" };

type RouteContext = {
  params: Promise<{ id: string }>;
};

const updateAdminProjectSchema = z
  .object({
    userId: z.string().nullable().optional(),
    isActive: z.boolean().optional(),
    name: z
      .string()
      .trim()
      .min(2, "Project name must be at least 2 characters")
      .max(100, "Project name cannot exceed 100 characters")
      .optional(),
    description: z
      .string()
      .trim()
      .max(500, "Description cannot exceed 500 characters")
      .optional(),
  })
  .strict();

interface PopulatedOwner {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  role: "admin" | "client";
  isActive: boolean;
}

function isPopulatedOwner(value: unknown): value is PopulatedOwner {
  return (
    typeof value === "object" &&
    value !== null &&
    "_id" in value &&
    "name" in value &&
    typeof (value as { name: unknown }).name === "string" &&
    "email" in value &&
    typeof (value as { email: unknown }).email === "string"
  );
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const csrfError = enforceSameOrigin(request);
    if (csrfError) {
      return csrfError;
    }

    const auth = await requireAdmin();
    if (!auth.ok) {
      return auth.response;
    }

    const rateLimitError = await enforceMutationRateLimit({
      scope: "admin-projects-update",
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
        { success: false, message: "Invalid project ID" },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    const bodyResult = await parseJsonRequest(request);
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const parsed = updateAdminProjectSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Invalid project payload",
        },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    const { userId, isActive, name, description } = parsed.data;
    if (
      userId === undefined &&
      isActive === undefined &&
      name === undefined &&
      description === undefined
    ) {
      return NextResponse.json(
        { success: false, message: "No valid fields provided" },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    await connectDB();

    const updateSet: Record<string, unknown> = {};

    if (userId !== undefined) {
      if (userId === null) {
        updateSet.userId = null;
      } else {
        if (!mongoose.Types.ObjectId.isValid(userId)) {
          return NextResponse.json(
            { success: false, message: "Invalid owner user ID" },
            { status: 400, headers: NO_STORE_HEADERS },
          );
        }

        const ownerExists = await User.exists({ _id: userId });
        if (!ownerExists) {
          return NextResponse.json(
            { success: false, message: "Target owner user not found" },
            { status: 404, headers: NO_STORE_HEADERS },
          );
        }

        updateSet.userId = new mongoose.Types.ObjectId(userId);
      }
    }

    if (isActive !== undefined) updateSet.isActive = isActive;
    if (name !== undefined) updateSet.name = name;
    if (description !== undefined) updateSet.description = description;

    const updated = await Project.findByIdAndUpdate(
      id,
      { $set: updateSet },
      { returnDocument: "after", runValidators: true },
    )
      .populate("userId", "name email role isActive")
      .lean();

    if (!updated) {
      return NextResponse.json(
        { success: false, message: "Project not found" },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    revalidateCacheTags([
      CACHE_TAGS.projects,
      CACHE_TAGS.monitors,
      CACHE_TAGS.dashboard,
      CACHE_TAGS.analytics,
      CACHE_TAGS.adminOverview,
      ...(userId !== undefined ? [CACHE_TAGS.incidents] : []),
    ]);

    const populatedOwner = isPopulatedOwner(updated.userId)
      ? updated.userId
      : null;

    return NextResponse.json(
      {
        success: true,
        message: "Project updated successfully",
        data: {
          id: updated._id.toString(),
          name: updated.name,
          description: updated.description ?? "",
          slug: updated.slug,
          isActive: updated.isActive,
          owner: populatedOwner
            ? {
                id: populatedOwner._id.toString(),
                name: populatedOwner.name,
                email: populatedOwner.email,
                role: populatedOwner.role,
                isActive: populatedOwner.isActive,
              }
            : null,
        },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    console.error("PATCH /api/admin/projects/[id] Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to update project" },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
