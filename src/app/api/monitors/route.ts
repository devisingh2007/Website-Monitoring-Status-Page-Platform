import connectDB from "@/lib/db";
import mongoose from "mongoose";
import { unstable_rethrow } from "next/navigation";
import { NextRequest, NextResponse } from "next/server";
import {
  CACHE_TAGS,
  revalidateCacheTags,
  userDashboardTag,
  userMonitorsTag,
} from "@/lib/cache-tags";
import { requireAuth } from "@/lib/auth/guards";
import { parseJsonRequest } from "@/lib/auth/route-helpers";
import { enforceMutationRateLimit } from "@/lib/auth/rate-limit";
import { canAccessProject } from "@/lib/auth/scoping";
import { validateMonitorTarget } from "@/lib/monitoring/validateUrl";
import { getMonitorsList } from "@/lib/queries/monitors";
import { enforceSameOrigin } from "@/lib/security/same-origin";
import { createMonitorSchema } from "@/lib/validation/monitors";
import Monitor from "@/models/Monitor";
import Project from "@/models/Project";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    const { searchParams } = request.nextUrl;
    const result = await getMonitorsList(auth.user, {
      page: Number(searchParams.get("page") || 1),
      limit: Number(searchParams.get("limit") || 12),
      search: searchParams.get("search"),
      status: searchParams.get("status"),
      type: searchParams.get("type"),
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
    console.error("GET Monitors Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch monitors",
      },
      { status: 500 },
    );
  }
}
// Monitor interval values are constrained by MONITOR_ALLOWED_INTERVALS (5-30m).
export async function POST(request: NextRequest) {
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
      scope: "monitors-create",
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

    const parsed = createMonitorSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message:
            parsed.error.issues[0]?.message || "Invalid monitor payload.",
        },
        { status: 400 },
      );
    }

    const {
      projectId,
      name: monitorName,
      url,
      type: validatedType,
      interval,
      timeout,
      expectedStatusCodes: uniqueStatusCodes,
    } = parsed.data;

    await connectDB();

    const targetValidation = await validateMonitorTarget(url);
    if (!targetValidation.valid) {
      return NextResponse.json(
        {
          success: false,
          message: targetValidation.message,
        },
        { status: 400 },
      );
    }

    const project = await Project.findById(projectId);

    if (!project) {
      return NextResponse.json(
        {
          success: false,
          message: "Project not found.",
        },
        { status: 404 },
      );
    }

    if (!canAccessProject(auth.user, project)) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Forbidden: You do not have permission to add monitors to this project.",
        },
        { status: 403 },
      );
    }

    if (!project.isActive) {
      return NextResponse.json(
        {
          success: false,
          message: "Cannot add a monitor to an inactive project.",
        },
        { status: 400 },
      );
    }

    const monitor = await Monitor.create({
      projectId: new mongoose.Types.ObjectId(projectId),
      name: monitorName,
      url: targetValidation.normalizedUrl || url,
      type: validatedType,
      interval,
      timeout,
      expectedStatusCodes: uniqueStatusCodes,
      status: "operational",
      enabled: true,
      failureCount: 0,
      nextCheckAt: new Date(),
      lastCheckedAt: null,
      lastResponseTime: null,
    });

    revalidateCacheTags([
      CACHE_TAGS.monitors,
      userMonitorsTag(auth.user.id),
      CACHE_TAGS.dashboard,
      userDashboardTag(auth.user.id),
      CACHE_TAGS.analytics,
      CACHE_TAGS.adminOverview,
    ]);

    return NextResponse.json(
      {
        success: true,
        message: "Monitor created successfully.",
        data: monitor,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("CREATE MONITOR ERROR:", error);

    if (error instanceof mongoose.Error.ValidationError) {
      return NextResponse.json(
        {
          success: false,
          message: error.message,
        },
        { status: 400 },
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Failed to create monitor.",
      },
      { status: 500 },
    );
  }
}
