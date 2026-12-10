import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import connectDB from "@/lib/db";
import { requireAdmin } from "@/lib/auth/guards";
import Monitor from "@/models/Monitor";
import Project from "@/models/Project";
import User from "@/models/User";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, max-age=0" };

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

interface PopulatedOwner {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  role: "admin" | "client";
  isActive: boolean;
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
    const owner = searchParams.get("owner") || "all";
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

    if (!["all", "active", "inactive"].includes(status)) {
      return NextResponse.json(
        { success: false, message: "Invalid status filter" },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    const filter: Record<string, unknown> = {};

    if (owner === "unassigned") {
      filter.userId = null;
    } else if (owner !== "all") {
      if (!mongoose.Types.ObjectId.isValid(owner)) {
        return NextResponse.json(
          { success: false, message: "Invalid owner filter" },
          { status: 400, headers: NO_STORE_HEADERS },
        );
      }
      filter.userId = new mongoose.Types.ObjectId(owner);
    }

    if (status === "active") {
      filter.isActive = true;
    } else if (status === "inactive") {
      filter.isActive = false;
    }

    if (search) {
      const escaped = escapeRegex(search.slice(0, 80));
      filter.$or = [
        { name: { $regex: escaped, $options: "i" } },
        { slug: { $regex: escaped, $options: "i" } },
      ];
    }

    const skip = (page - 1) * limit;

    const [projects, total, owners] = await Promise.all([
      Project.find(filter)
        .select("userId name description slug isActive createdAt updatedAt")
        .populate("userId", "name email role isActive")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Project.countDocuments(filter),
      User.find()
        .select("name email role isActive")
        .sort({ name: 1 })
        .lean(),
    ]);

    const projectIds = projects.map((project) => project._id);
    const monitorStatsMap = new Map<
      string,
      { total: number; operational: number; down: number; paused: number }
    >();

    if (projectIds.length > 0) {
      const statsAgg = await Monitor.aggregate<{
        _id: mongoose.Types.ObjectId;
        total: number;
        operational: number;
        down: number;
        paused: number;
      }>([
        { $match: { projectId: { $in: projectIds } } },
        {
          $group: {
            _id: "$projectId",
            total: { $sum: 1 },
            operational: {
              $sum: { $cond: [{ $eq: ["$status", "operational"] }, 1, 0] },
            },
            down: {
              $sum: { $cond: [{ $eq: ["$status", "down"] }, 1, 0] },
            },
            paused: {
              $sum: { $cond: [{ $eq: ["$status", "paused"] }, 1, 0] },
            },
          },
        },
      ]);

      for (const row of statsAgg) {
        monitorStatsMap.set(row._id.toString(), {
          total: row.total,
          operational: row.operational,
          down: row.down,
          paused: row.paused,
        });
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
        owners: owners.map((user) => ({
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
          isActive: user.isActive,
        })),
        data: projects.map((project) => {
          const populatedOwner =
            project.userId &&
            typeof project.userId === "object" &&
            "email" in project.userId
              ? (project.userId as unknown as PopulatedOwner)
              : null;

          const stats = monitorStatsMap.get(project._id.toString()) ?? {
            total: 0,
            operational: 0,
            down: 0,
            paused: 0,
          };

          return {
            id: project._id.toString(),
            name: project.name,
            description: project.description ?? "",
            slug: project.slug,
            isActive: project.isActive,
            createdAt: project.createdAt,
            updatedAt: project.updatedAt,
            owner: populatedOwner
              ? {
                  id: populatedOwner._id.toString(),
                  name: populatedOwner.name,
                  email: populatedOwner.email,
                  role: populatedOwner.role,
                  isActive: populatedOwner.isActive,
                }
              : null,
            monitors: stats,
          };
        }),
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("GET /api/admin/projects Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to load projects" },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
