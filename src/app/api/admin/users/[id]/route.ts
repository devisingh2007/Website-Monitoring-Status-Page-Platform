import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { z } from "zod";
import { CACHE_TAGS, revalidateCacheTags } from "@/lib/cache-tags";
import connectDB from "@/lib/db";
import { requireAdmin } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { enforceMutationRateLimit } from "@/lib/auth/rate-limit";
import { parseJsonRequest } from "@/lib/auth/route-helpers";
import { enforceSameOrigin } from "@/lib/security/same-origin";
import Monitor from "@/models/Monitor";
import Project from "@/models/Project";
import User from "@/models/User";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, max-age=0" };

type RouteContext = {
  params: Promise<{ id: string }>;
};

const updateUserSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(80, "Name cannot exceed 80 characters")
      .optional(),
    role: z.enum(["admin", "client"]).optional(),
    isActive: z.boolean().optional(),
    forceLogout: z.boolean().optional(),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters")
      .max(128, "New password cannot exceed 128 characters")
      .optional(),
  })
  .strict();

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) {
      return auth.response;
    }

    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid user ID" },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    await connectDB();

    const [user, projects] = await Promise.all([
      User.findById(id)
        .select("name email role isActive lastLoginAt createdAt updatedAt")
        .lean(),
      Project.find({ userId: id })
        .select("name slug isActive createdAt")
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    if (!user) {
      return NextResponse.json(
        { success: false, message: "User not found" },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    const projectIds = projects.map((project) => project._id);
    const monitorCountByProject = new Map<string, number>();

    if (projectIds.length > 0) {
      const monitorAgg = await Monitor.aggregate<{
        _id: mongoose.Types.ObjectId;
        count: number;
      }>([
        { $match: { projectId: { $in: projectIds } } },
        { $group: { _id: "$projectId", count: { $sum: 1 } } },
      ]);

      for (const row of monitorAgg) {
        monitorCountByProject.set(row._id.toString(), row.count);
      }
    }

    return NextResponse.json(
      {
        success: true,
        data: {
          user: {
            id: user._id.toString(),
            name: user.name,
            email: user.email,
            role: user.role,
            isActive: user.isActive,
            lastLoginAt: user.lastLoginAt,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt,
          },
          projects: projects.map((project) => ({
            id: project._id.toString(),
            name: project.name,
            slug: project.slug,
            isActive: project.isActive,
            monitorCount:
              monitorCountByProject.get(project._id.toString()) ?? 0,
            createdAt: project.createdAt,
          })),
        },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    console.error("GET /api/admin/users/[id] Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to fetch user details" },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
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
      scope: "admin-users-update",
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
        { success: false, message: "Invalid user ID" },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    const bodyResult = await parseJsonRequest(request);
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const parsed = updateUserSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Invalid update payload",
        },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    const { name, role, isActive, forceLogout, newPassword } = parsed.data;

    if (
      name === undefined &&
      role === undefined &&
      isActive === undefined &&
      !forceLogout &&
      newPassword === undefined
    ) {
      return NextResponse.json(
        { success: false, message: "No valid update fields provided" },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    if (id === auth.user.id) {
      if (isActive === false) {
        return NextResponse.json(
          {
            success: false,
            message: "You cannot disable your own admin account",
          },
          { status: 400, headers: NO_STORE_HEADERS },
        );
      }

      if (role === "client") {
        return NextResponse.json(
          {
            success: false,
            message: "You cannot demote your own admin account",
          },
          { status: 400, headers: NO_STORE_HEADERS },
        );
      }
    }

    await connectDB();

    const targetUser = await User.findById(id).select("role isActive").lean();

    if (!targetUser) {
      return NextResponse.json(
        { success: false, message: "User not found" },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    const nextRole = role ?? targetUser.role;
    const nextIsActive = isActive ?? targetUser.isActive;
    const wasActiveAdmin = targetUser.role === "admin" && targetUser.isActive;
    const staysActiveAdmin = nextRole === "admin" && nextIsActive;

    if (wasActiveAdmin && !staysActiveAdmin) {
      const otherActiveAdmins = await User.countDocuments({
        _id: { $ne: id },
        role: "admin",
        isActive: true,
      });

      if (otherActiveAdmins === 0) {
        return NextResponse.json(
          {
            success: false,
            message:
              "At least one active admin account must remain on the platform",
          },
          { status: 400, headers: NO_STORE_HEADERS },
        );
      }
    }

    const setFields: Record<string, unknown> = {};
    if (name !== undefined) setFields.name = name;
    if (role !== undefined) setFields.role = role;
    if (isActive !== undefined) setFields.isActive = isActive;
    if (newPassword !== undefined) {
      setFields.passwordHash = await hashPassword(newPassword);
    }

    const shouldRevokeSessions =
      Boolean(forceLogout) ||
      isActive === false ||
      newPassword !== undefined ||
      (role !== undefined && role !== targetUser.role);

    const updateDoc: {
      $set?: Record<string, unknown>;
      $inc?: { tokenVersion: number };
    } = {};

    if (Object.keys(setFields).length > 0) {
      updateDoc.$set = setFields;
    }
    if (shouldRevokeSessions) {
      updateDoc.$inc = { tokenVersion: 1 };
    }

    const updatedUser = await User.findByIdAndUpdate(id, updateDoc, {
      returnDocument: "after",
      runValidators: true,
    })
      .select("name email role isActive lastLoginAt createdAt updatedAt")
      .lean();

    if (!updatedUser) {
      return NextResponse.json(
        { success: false, message: "User not found" },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    revalidateCacheTags([CACHE_TAGS.users, CACHE_TAGS.adminOverview]);

    return NextResponse.json(
      {
        success: true,
        message: "User updated successfully",
        data: {
          id: updatedUser._id.toString(),
          name: updatedUser.name,
          email: updatedUser.email,
          role: updatedUser.role,
          isActive: updatedUser.isActive,
          lastLoginAt: updatedUser.lastLoginAt,
          createdAt: updatedUser.createdAt,
          updatedAt: updatedUser.updatedAt,
        },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    console.error("PATCH /api/admin/users/[id] Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to update user" },
      { status: 500, headers: NO_STORE_HEADERS },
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

    const auth = await requireAdmin();
    if (!auth.ok) {
      return auth.response;
    }

    const rateLimitError = await enforceMutationRateLimit({
      scope: "admin-users-delete",
      identifier: auth.user.id,
      limit: 30,
      windowMs: 60_000,
    });
    if (rateLimitError) {
      return rateLimitError;
    }

    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid user ID" },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    if (id === auth.user.id) {
      return NextResponse.json(
        {
          success: false,
          message: "You cannot delete your own admin account",
        },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    await connectDB();

    const targetUser = await User.findById(id).select("role isActive").lean();

    if (!targetUser) {
      return NextResponse.json(
        { success: false, message: "User not found" },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    const [otherActiveAdmins, ownedProjects] = await Promise.all([
      targetUser.role === "admin" && targetUser.isActive
        ? User.countDocuments({
            _id: { $ne: id },
            role: "admin",
            isActive: true,
          })
        : Promise.resolve(1),
      Project.countDocuments({ userId: id }),
    ]);

    if (
      targetUser.role === "admin" &&
      targetUser.isActive &&
      otherActiveAdmins === 0
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "At least one active admin account must remain on the platform",
        },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    if (ownedProjects > 0) {
      return NextResponse.json(
        {
          success: false,
          message: `This user owns ${ownedProjects} project(s). Reassign or delete them before deleting the user.`,
        },
        { status: 409, headers: NO_STORE_HEADERS },
      );
    }

    await User.findByIdAndDelete(id);

    revalidateCacheTags([CACHE_TAGS.users, CACHE_TAGS.adminOverview]);

    return NextResponse.json(
      { success: true, message: "User deleted successfully" },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    console.error("DELETE /api/admin/users/[id] Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to delete user" },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
