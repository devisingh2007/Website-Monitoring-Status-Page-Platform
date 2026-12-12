import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { CACHE_TAGS, monitorTag, revalidateCacheTags } from "@/lib/cache-tags";
import connectDB from "@/lib/db";
import { requireAuth } from "@/lib/auth/guards";
import { canAccessProjectById } from "@/lib/auth/scoping";
import {
  MonitorCheckError,
  runMonitorCheck,
} from "@/lib/monitoring/run-monitor-check";
import Monitor from "@/models/Monitor";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: RouteContext) {
  try {
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid monitor ID" },
        { status: 400 },
      );
    }

    await connectDB();

    const monitor = await Monitor.findById(id).select("projectId").lean();
    if (!monitor) {
      return NextResponse.json(
        { success: false, message: "Monitor not found" },
        { status: 404 },
      );
    }

    const hasAccess = await canAccessProjectById(auth.user, monitor.projectId);
    if (!hasAccess) {
      return NextResponse.json(
        {
          success: false,
          message: "Forbidden: You do not have permission to check this monitor",
        },
        { status: 403 },
      );
    }

    const result = await runMonitorCheck(id);
    const incidentsChanged =
      result.incidentResult?.action === "incident_created" ||
      result.incidentResult?.action === "incident_resolved";

    revalidateCacheTags([
      monitorTag(id),
      CACHE_TAGS.monitors,
      CACHE_TAGS.dashboard,
      CACHE_TAGS.analytics,
      CACHE_TAGS.adminOverview,
      ...(incidentsChanged ? [CACHE_TAGS.incidents] : []),
    ]);
    return NextResponse.json({
      success: true,
      message: "Monitor check complete",
      data: result,
    });
  } catch (error) {
    if (error instanceof MonitorCheckError) {
      return NextResponse.json(
        {
          success: false,
          message: error.message,
        },
        { status: error.statusCode },
      );
    }

    const message =
      error instanceof Error ? error.message : "Health check failed";

    console.error("Manual Monitor Check:", error);

    return NextResponse.json(
      {
        success: false,
        message,
      },
      { status: 500 },
    );
  }
}
