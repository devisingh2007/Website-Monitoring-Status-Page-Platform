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
import { runWithOptionalTransaction } from "@/lib/with-optional-transaction";

type RouteContext = {
  params: Promise<{ id: string }>;
};


export async function GET(_request: Request,{ params }: RouteContext) {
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
        { status: result.status }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: result.data,
      },
      { status: 200 }
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("GET MONITOR ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Failed to fetch monitor" },
      { status: 500 }
    );
  }
}


export async function PATCH(request: Request,{ params }: RouteContext) {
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
        { status: 400 }
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid JSON body" },
        { status: 400 }
      );
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid request body" },
        { status: 400 }
      );
    }

    const monitor = await Monitor.findById(id);

    if (!monitor) {
      return NextResponse.json(
        { success: false, message: "Monitor not found" },
        { status: 404 }
      );
    }

    const hasAccess = await canAccessProjectById(auth.user, monitor.projectId);
    if (!hasAccess) {
      return NextResponse.json(
        { success: false, message: "Forbidden: You do not have permission to edit this monitor" },
        { status: 403 }
      );
    }

    const data = body as Record<string, unknown>;

    const allowedFields = ["name","url","type","interval","timeout","expectedStatusCodes","enabled"];

    const providedFields = Object.keys(data);

    if (
      providedFields.length === 0 ||
      providedFields.some(
        (field) => !allowedFields.includes(field)
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "No valid editable fields provided.",
        },
        { status: 400 }
      );
    }

    
    if (data.name !== undefined) {
      if (typeof data.name !== "string") {
        return NextResponse.json(
          { success: false, message: "Monitor name must be text." },
          { status: 400 }
        );
      }

      const name = data.name.trim();

      if (name.length < 2 || name.length > 100) {
        return NextResponse.json(
          {
            success: false,
            message: "Monitor name must be between 2 and 100 characters.",
          },
          { status: 400 }
        );
      }

      monitor.name = name;
    }

    
    if (data.url !== undefined) {
      if (
        typeof data.url !== "string" ||
        data.url.trim().length === 0 ||
        data.url.trim().length > 2048
      ) {
        return NextResponse.json(
          { success: false, message: "Invalid URL." },
          { status: 400 }
        );
      }

      let parsedUrl: URL;

      try {
        parsedUrl = new URL(data.url.trim());
      } catch {
        return NextResponse.json(
          { success: false, message: "Please provide a valid URL." },
          { status: 400 }
        );
      }

      if (
        (parsedUrl.protocol !== "http:" &&
          parsedUrl.protocol !== "https:") ||
        !parsedUrl.hostname ||
        parsedUrl.username ||
        parsedUrl.password
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Only valid HTTP and HTTPS URLs are supported.",
          },
          { status: 400 }
        );
      }

      const targetValidation = await validateMonitorTarget(parsedUrl.toString());
      if (!targetValidation.valid) {
        return NextResponse.json(
          {
            success: false,
            message: targetValidation.message,
          },
          { status: 400 }
        );
      }

      monitor.url = targetValidation.normalizedUrl || parsedUrl.toString();
    }

    if (data.type !== undefined) {
      if (
        data.type !== "website" &&
        data.type !== "api"
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Monitor type must be website or api.",
          },
          { status: 400 }
        );
      }

      monitor.type = data.type;
    }

    if (data.interval !== undefined) {
      const allowedIntervals = [
        300, 600, 900, 1200, 1500, 1800,
      ];

      if (
        typeof data.interval !== "number" ||
        !Number.isInteger(data.interval) ||
        !allowedIntervals.includes(data.interval)
      ) {
        return NextResponse.json(
          { success: false, message: "Invalid monitor interval." },
          { status: 400 }
        );
      }

      monitor.interval = data.interval;
    }

    if (data.timeout !== undefined) {
      if (
        typeof data.timeout !== "number" ||
        !Number.isInteger(data.timeout) ||
        data.timeout < 1000 ||
        data.timeout > 30000
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Timeout must be between 1000 and 30000 milliseconds.",
          },
          { status: 400 }
        );
      }

      monitor.timeout = data.timeout;
    }

    if (data.expectedStatusCodes !== undefined) {
      const codes = data.expectedStatusCodes;

      if (
        !Array.isArray(codes) ||
        codes.length === 0 ||
        codes.length > 20 ||
        codes.some(
          (code: unknown) =>
            typeof code !== "number" ||
            !Number.isInteger(code) ||
            code < 200 ||
            code > 599
        )
      ) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Expected status codes must be integers between 200 and 599.",
          },
          { status: 400 }
        );
      }

      const validCodes = codes as number[];

      if (new Set(validCodes).size !== validCodes.length) {
        return NextResponse.json(
          {
            success: false,
            message: "Duplicate expected status codes are not allowed.",
          },
          { status: 400 }
        );
      }

      monitor.expectedStatusCodes = validCodes;
    }

    if (data.enabled !== undefined) {
      if (typeof data.enabled !== "boolean") {
        return NextResponse.json(
          {
            success: false,
            message: "Enabled must be true or false.",
          },
          { status: 400 }
        );
      }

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
      { status: 200 }
    );
  } catch (error) {
    console.error("UPDATE MONITOR ERROR:", error);

    if (error instanceof mongoose.Error.ValidationError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { success: false, message: "Failed to update monitor." },
      { status: 500 }
    );
  }
}

// ==========================================
// DELETE MONITOR
// ==========================================

export async function DELETE(request: Request,{ params }: RouteContext) {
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
        { status: 400 }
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
        { status: 404 }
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
          message: "Forbidden: You do not have permission to delete this monitor",
        },
        { status: 403 }
      );
    }

    const deletedCounts = await runWithOptionalTransaction(async (session) => {
      const sessionOption = session ? { session } : undefined;
      const monitor = await Monitor.findById(id, null, sessionOption);

      if (!monitor) {
        throw new Error("MONITOR_NOT_FOUND");
      }

      const incidents = await Incident.find({ monitorId: id }, null, sessionOption)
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
      { status: 200 }
    );
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "MONITOR_NOT_FOUND"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Monitor not found",
        },
        { status: 404 }
      );
    }

    console.error("DELETE MONITOR ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to delete monitor.",
      },
      { status: 500 }
    );
  }
}
