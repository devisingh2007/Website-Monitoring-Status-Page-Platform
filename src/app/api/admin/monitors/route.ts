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

interface PopulatedProject {
  _id: mongoose.Types.ObjectId;
  name: string;
  slug: string;
  isActive: boolean;
  userId?: mongoose.Types.ObjectId | null;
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
    const status = searchParams.get("status") || "all";
    const projectId = searchParams.get("projectId") || "all";
    const userId = searchParams.get("userId") || "all";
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

    if (!["all", "operational", "down", "paused"].includes(status)) {
      return NextResponse.json(
        { success: false, message: "Invalid monitor status filter" },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    if (
      projectId !== "all" &&
      !mongoose.Types.ObjectId.isValid(projectId)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid project ID filter" },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    if (
      userId !== "all" &&
      userId !== "unassigned" &&
      !mongoose.Types.ObjectId.isValid(userId)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid user ID filter" },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    const filter: Record<string, unknown> = {};

    if (status !== "all") {
      filter.status = status;
    }

    if (search) {
      const escaped = escapeRegex(search.slice(0, 80));
      filter.$or = [
        { name: { $regex: escaped, $options: "i" } },
        { url: { $regex: escaped, $options: "i" } },
      ];
    }

    if (userId !== "all") {
      const projectOwnerFilter: Record<string, unknown> =
        userId === "unassigned"
          ? { userId: null }
          : { userId: new mongoose.Types.ObjectId(userId) };

      if (projectId !== "all") {
        projectOwnerFilter._id = new mongoose.Types.ObjectId(projectId);
      }

      const matchingProjects = await Project.find(projectOwnerFilter)
        .select("_id")
        .lean();

      if (matchingProjects.length === 0) {
        return NextResponse.json(
          {
            success: true,
            pagination: { total: 0, page, limit, totalPages: 0 },
            data: [],
          },
          { status: 200, headers: NO_STORE_HEADERS },
        );
      }

      filter.projectId = {
        $in: matchingProjects.map((project) => project._id),
      };
    } else if (projectId !== "all") {
      filter.projectId = new mongoose.Types.ObjectId(projectId);
    }

    const skip = (page - 1) * limit;

    const [monitors, total] = await Promise.all([
      Monitor.find(filter)
        .select(
          "name url type status enabled interval failureCount lastCheckedAt lastResponseTime projectId",
        )
        .populate("projectId", "name slug isActive userId")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Monitor.countDocuments(filter),
    ]);

    const ownerIdSet = new Set<string>();
    for (const monitor of monitors) {
      const project =
        monitor.projectId &&
        typeof monitor.projectId === "object" &&
        "name" in monitor.projectId
          ? (monitor.projectId as unknown as PopulatedProject)
          : null;
      if (project?.userId) {
        ownerIdSet.add(project.userId.toString());
      }
    }

    const ownerMap = new Map<
      string,
      { id: string; name: string; email: string; role: "admin" | "client" }
    >();

    if (ownerIdSet.size > 0) {
      const owners = await User.find({
        _id: {
          $in: [...ownerIdSet].map((id) => new mongoose.Types.ObjectId(id)),
        },
      })
        .select("name email role")
        .lean();

      for (const owner of owners) {
        ownerMap.set(owner._id.toString(), {
          id: owner._id.toString(),
          name: owner.name,
          email: owner.email,
          role: owner.role,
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
        data: monitors.map((monitor) => {
          const project =
            monitor.projectId &&
            typeof monitor.projectId === "object" &&
            "name" in monitor.projectId
              ? (monitor.projectId as unknown as PopulatedProject)
              : null;

          const owner =
            project?.userId ? ownerMap.get(project.userId.toString()) ?? null : null;

          return {
            id: monitor._id.toString(),
            name: monitor.name,
            url: monitor.url,
            type: monitor.type,
            status: monitor.status,
            enabled: monitor.enabled,
            interval: monitor.interval,
            failureCount: monitor.failureCount,
            lastCheckedAt: monitor.lastCheckedAt,
            lastResponseTime: monitor.lastResponseTime,
            project: project
              ? {
                  id: project._id.toString(),
                  name: project.name,
                  slug: project.slug,
                  isActive: project.isActive,
                }
              : null,
            owner,
          };
        }),
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("GET /api/admin/monitors Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to load monitors" },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
