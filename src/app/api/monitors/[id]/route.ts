import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { CACHE_TAGS, monitorTag, revalidateCacheTags } from "@/lib/cache-tags";
import CheckResult from "@/models/CheckResult";
import Incident from "@/models/Incident";
import IncidentHistory from "@/models/IncidentHistory";
import Monitor from "@/models/Monitor";
import connectDB from "@/lib/db";
import { requireAuth } from "@/lib/auth/guards";
import { enforceMutationRateLimit } from "@/lib/auth/rate-limit";
import { canAccessProjectById } from "@/lib/auth/scoping";
import { validateMonitorTarget } from "@/lib/monitoring/validateUrl";
import { getMonitorDetails } from "@/lib/queries/monitors";
import { enforceSameOrigin } from "@/lib/security/same-origin";
import { updateMonitorSchema } from "@/lib/validation/monitors";
import { runWithOptionalTransaction } from "@/lib/with-optional-transaction";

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
    const result = await getMonitorDetails(auth.user, id);

    if (!result.ok) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: result.status },
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: result.data,
      },
      { status: 200 },
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("GET MONITOR ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Failed to fetch monitor" },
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
      scope: "monitors-update",
      identifier: auth.user.id,
      limit: 60,
      windowMs: 60_000,
    });
    if (rateLimitError) {
      return rateLimitError;
    }

    await connectDB();

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid monitor ID" },
        { status: 400 },
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid JSON body" },
        { status: 400 },
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, message: "Invalid request body" },
        { status: 400 },
      );
    }

    const monitor = await Monitor.findById(id);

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
          message: "Forbidden: You do not have permission to edit this monitor",
        },
        { status: 403 },
      );
    }

    const parsed = updateMonitorSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message:
            parsed.error.issues[0]?.message ||
            "No valid editable fields provided.",
        },
        { status: 400 },
      );
    }

    const data = parsed.data;

    if (data.name !== undefined) {
      monitor.name = data.name;
    }

    if (data.url !== undefined) {
      const targetValidation = await validateMonitorTarget(data.url);
      if (!targetValidation.valid) {
        return NextResponse.json(
          {
            success: false,
            message: targetValidation.message,
          },
          { status: 400 },
        );
      }

      monitor.url = targetValidation.normalizedUrl || data.url;
    }

    if (data.type !== undefined) {
      monitor.type = data.type;
    }

    if (data.interval !== undefined) {
      monitor.interval = data.interval;
    }

    if (data.timeout !== undefined) {
      monitor.timeout = data.timeout;
    }

    if (data.expectedStatusCodes !== undefined) {
      monitor.expectedStatusCodes = data.expectedStatusCodes;
    }

    if (data.enabled !== undefined) {
      if (data.enabled !== monitor.enabled) {
        monitor.enabled = data.enabled;

        if (data.enabled) {
          monitor.status = "operational";
          monitor.failureCount = 0;
          monitor.nextCheckAt = new Date();
        } else {
          monitor.status = "paused";
          monitor.lockedUntil = null;
        }
      }
    }

    await monitor.save();

    revalidateCacheTags([
      monitorTag(id),
      CACHE_TAGS.monitors,
      CACHE_TAGS.dashboard,
      CACHE_TAGS.analytics,
      CACHE_TAGS.adminOverview,
    ]);

    return NextResponse.json(
      {
        success: true,
        message: "Monitor updated successfully.",
        data: monitor,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("UPDATE MONITOR ERROR:", error);

    if (error instanceof mongoose.Error.ValidationError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 400 },
      );
    }

    return NextResponse.json(
      { success: false, message: "Failed to update monitor." },
      { status: 500 },
    );
  }
}

// ==========================================
// DELETE MONITOR
// ==========================================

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
      scope: "monitors-delete",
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
        {
          success: false,
          message: "Invalid monitor ID",
        },
        { status: 400 },
      );
    }

    const existingMonitor = await Monitor.findById(id)
      .select("projectId")
      .lean();

    if (!existingMonitor) {
      return NextResponse.json(
        {
          success: false,
          message: "Monitor not found",
        },
        { status: 404 },
      );
    }

    const hasAccess = await canAccessProjectById(
      auth.user,
      existingMonitor.projectId,
    );
    if (!hasAccess) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Forbidden: You do not have permission to delete this monitor",
        },
        { status: 403 },
      );
    }

    const deletedCounts = await runWithOptionalTransaction(async (session) => {
      const sessionOption = session ? { session } : undefined;
      const monitor = await Monitor.findById(id, null, sessionOption);

      if (!monitor) {
        throw new Error("MONITOR_NOT_FOUND");
      }

      const incidents = await Incident.find(
        { monitorId: id },
        null,
        sessionOption,
      )
        .select("_id")
        .lean();

      const incidentIds = incidents.map((incident) => incident._id);

      const historyResult = await IncidentHistory.deleteMany(
        {
          incidentId: { $in: incidentIds },
        },
        sessionOption,
      );

      const incidentResult = await Incident.deleteMany(
        { monitorId: id },
        sessionOption,
      );

      const checkResult = await CheckResult.deleteMany(
        { monitorId: id },
        sessionOption,
      );

      await Monitor.findByIdAndDelete(id, sessionOption);

      return {
        checkResults: checkResult.deletedCount,
        incidents: incidentResult.deletedCount,
        incidentHistories: historyResult.deletedCount,
      };
    });

    revalidateCacheTags([
      monitorTag(id),
      CACHE_TAGS.monitors,
      CACHE_TAGS.dashboard,
      CACHE_TAGS.analytics,
      CACHE_TAGS.adminOverview,
      ...(deletedCounts.incidents > 0 ? [CACHE_TAGS.incidents] : []),
    ]);

    return NextResponse.json(
      {
        success: true,
        message: "Monitor and related records deleted successfully.",
        data: deletedCounts,
      },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof Error && error.message === "MONITOR_NOT_FOUND") {
      return NextResponse.json(
        {
          success: false,
          message: "Monitor not found",
        },
        { status: 404 },
      );
    }

    console.error("DELETE MONITOR ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to delete monitor.",
      },
      { status: 500 },
    );
  }
}
