import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { z } from "zod";
import connectDB from "@/lib/db";
import { requireAdmin } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import {
  emailFieldSchema,
  isDuplicateKeyError,
  parseJsonRequest,
} from "@/lib/auth/route-helpers";
import { Monitor, Project, User } from "@/models";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, max-age=0" };

const createUserSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name cannot exceed 80 characters"),
  email: emailFieldSchema,
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password cannot exceed 128 characters"),
  role: z.enum(["admin", "client"]).optional().default("client"),
  isActive: z.boolean().optional().default(true),
});

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(request: Request) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) {
      return auth.response;
    }

    await connectDB();

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() ?? "";
    const role = searchParams.get("role") || "all";
    const status = searchParams.get("status") || "all";
    const page = Number(searchParams.get("page") || 1);
    const limit = Number(searchParams.get("limit") || 20);

    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 50
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid pagination parameters" },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    if (!["all", "admin", "client"].includes(role)) {
      return NextResponse.json(
        { success: false, message: "Invalid role filter" },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    if (!["all", "active", "disabled"].includes(status)) {
      return NextResponse.json(
        { success: false, message: "Invalid status filter" },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    const filter: Record<string, unknown> = {};
    if (role !== "all") {
      filter.role = role;
    }
    if (status === "active") {
      filter.isActive = true;
    } else if (status === "disabled") {
      filter.isActive = false;
    }
    if (search) {
      const escaped = escapeRegex(search.slice(0, 80));
      filter.$or = [
        { name: { $regex: escaped, $options: "i" } },
        { email: { $regex: escaped, $options: "i" } },
      ];
    }

    const skip = (page - 1) * limit;

    const [users, total] = await Promise.all([
      User.find(filter)
        .select("name email role isActive lastLoginAt createdAt updatedAt")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    const userObjectIds = users.map(
      (user) => new mongoose.Types.ObjectId(user._id.toString()),
    );

    const projectCountByUser = new Map<string, number>();
    const monitorCountByUser = new Map<string, number>();

    if (userObjectIds.length > 0) {
      const projects = await Project.find({ userId: { $in: userObjectIds } })
        .select("_id userId")
        .lean();

      const projectOwnerMap = new Map<string, string>();
      const projectIds: mongoose.Types.ObjectId[] = [];

      for (const project of projects) {
        const ownerId = project.userId?.toString();
        if (!ownerId) continue;
        projectCountByUser.set(
          ownerId,
          (projectCountByUser.get(ownerId) ?? 0) + 1,
        );
        projectOwnerMap.set(project._id.toString(), ownerId);
        projectIds.push(project._id);
      }

      if (projectIds.length > 0) {
        const monitorAgg = await Monitor.aggregate<{
          _id: mongoose.Types.ObjectId;
          count: number;
        }>([
          { $match: { projectId: { $in: projectIds } } },
          { $group: { _id: "$projectId", count: { $sum: 1 } } },
        ]);

        for (const row of monitorAgg) {
          const ownerId = projectOwnerMap.get(row._id.toString());
          if (ownerId) {
            monitorCountByUser.set(
              ownerId,
              (monitorCountByUser.get(ownerId) ?? 0) + row.count,
            );
          }
        }
      }
    }

    return NextResponse.json(
      {
        success: true,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
        data: users.map((user) => {
          const id = user._id.toString();
          return {
            id,
            name: user.name,
            email: user.email,
            role: user.role,
            isActive: user.isActive,
            lastLoginAt: user.lastLoginAt,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt,
            projectCount: projectCountByUser.get(id) ?? 0,
            monitorCount: monitorCountByUser.get(id) ?? 0,
          };
        }),
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    console.error("GET /api/admin/users Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to load users" },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) {
      return auth.response;
    }

    const bodyResult = await parseJsonRequest(request);
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const parsed = createUserSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Invalid user payload",
        },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    const { name, email, password, role, isActive } = parsed.data;

    await connectDB();

    const existing = await User.findOne({ email }).select("_id").lean();
    if (existing) {
      return NextResponse.json(
        {
          success: false,
          message: "An account with this email already exists",
        },
        { status: 409, headers: NO_STORE_HEADERS },
      );
    }

    const passwordHash = await hashPassword(password);

    const created = await User.create({
      name,
      email,
      passwordHash,
      role,
      isActive,
      tokenVersion: 0,
      lastLoginAt: null,
    });

    return NextResponse.json(
      {
        success: true,
        message: "User account created successfully",
        data: {
          id: created._id.toString(),
          name: created.name,
          email: created.email,
          role: created.role,
          isActive: created.isActive,
          lastLoginAt: created.lastLoginAt,
          createdAt: created.createdAt,
          updatedAt: created.updatedAt,
          projectCount: 0,
          monitorCount: 0,
        },
      },
      { status: 201, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return NextResponse.json(
        {
          success: false,
          message: "An account with this email already exists",
        },
        { status: 409, headers: NO_STORE_HEADERS },
      );
    }

    console.error("POST /api/admin/users Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to create user account" },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
