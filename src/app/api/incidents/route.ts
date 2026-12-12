import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { CACHE_TAGS, revalidateCacheTags } from "@/lib/cache-tags";
import connectDB from "@/lib/db";
import { requireAuth } from "@/lib/auth/guards";
import { enforceMutationRateLimit } from "@/lib/auth/rate-limit";
import { checkMonitorAccess } from "@/lib/auth/scoping";
import { getIncidentsList } from "@/lib/queries/incidents";
import { enforceSameOrigin } from "@/lib/security/same-origin";
import Incident from "@/models/Incident";
import IncidentHistory from "@/models/IncidentHistory";
import { runWithOptionalTransaction } from "@/lib/with-optional-transaction";

export async function GET(request: Request) {
  try {
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    const { searchParams } = new URL(request.url);
    const result = await getIncidentsList(auth.user, {
      monitorId: searchParams.get("monitorId"),
      status: searchParams.get("status"),
      severity: searchParams.get("severity"),
      countOnly: searchParams.get("countOnly") === "true",
      page: Number(searchParams.get("page") || 1),
      limit: Number(searchParams.get("limit") || 10),
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: result.status },
      );
    }

    return NextResponse.json(
      {
        success: true,
        pagination: result.pagination,
        data: result.data,
      },
      { status: 200 },
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("GET Incidents Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch incidents",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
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
      scope: "incidents-create",
      identifier: auth.user.id,
      limit: 30,
      windowMs: 60_000,
    });
    if (rateLimitError) {
      return rateLimitError;
    }

    let body: Record<string, unknown>;
    try {
      const raw = await request.json();
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        return NextResponse.json(
          { success: false, message: "Invalid request body" },
          { status: 400 },
        );
      }
      body = raw as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid JSON body" },
        { status: 400 },
      );
    }

    const { monitorId, title, description, severity, status } = body;

    if (
      typeof monitorId !== "string" ||
      typeof title !== "string" ||
      typeof description !== "string" ||
      typeof severity !== "string" ||
      !monitorId ||
      !title ||
      !description ||
      !severity
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "monitorId, title, description and severity are required",
        },
        { status: 400 },
      );
    }

    if (!mongoose.Types.ObjectId.isValid(monitorId)) {
      return NextResponse.json(
        { success: false, message: "Invalid monitor ID" },
        { status: 400 },
      );
    }

    if (
      title.trim().length < 3 ||
      title.trim().length > 150 ||
      description.trim().length < 3 ||
      description.trim().length > 1000
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid title or description" },
        { status: 400 },
      );
    }

    const allowedSeverities = ["minor", "major", "critical"] as const;
    const validatedSeverity = allowedSeverities.find((s) => s === severity);

    if (!validatedSeverity) {
      return NextResponse.json(
        { success: false, message: "Invalid incident severity" },
        { status: 400 },
      );
    }

    const allowedStatuses = [
      "investigating",
      "identified",
      "monitoring",
      "resolved",
    ] as const;
    const validatedStatus =
      status === undefined
        ? ("investigating" as const)
        : allowedStatuses.find((s) => s === status);

    if (!validatedStatus) {
      return NextResponse.json(
        { success: false, message: "Invalid incident status" },
        { status: 400 },
      );
    }

    await connectDB();

    const access = await checkMonitorAccess(auth.user, monitorId);

    if (!access.exists) {
      return NextResponse.json(
        { success: false, message: "Monitor not found" },
        { status: 404 },
      );
    }

    if (!access.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: "Forbidden: You do not have permission to create incidents for this monitor",
        },
        { status: 403 },
      );
    }

    const createdIncident = await runWithOptionalTransaction(async (session) => {
      const [incident] = await Incident.create(
        [
          {
            monitorId,
            title: title.trim(),
            description: description.trim(),
            severity: validatedSeverity,
            status: validatedStatus,
            isManual: true,
            ...(validatedStatus === "resolved" && {
              resolvedAt: new Date(),
            }),
          },
        ],
        session ? { session } : undefined,
      );

      await IncidentHistory.create(
        [
          {
            incidentId: incident._id,
            message: `Incident manually created: ${incident.title}`,
            status: incident.status,
          },
        ],
        session ? { session } : undefined,
      );

      return incident;
    });

    revalidateCacheTags([
      CACHE_TAGS.incidents,
      CACHE_TAGS.dashboard,
      CACHE_TAGS.analytics,
      CACHE_TAGS.adminOverview,
    ]);

    return NextResponse.json(
      {
        success: true,
        message: "Incident created successfully",
        data: createdIncident,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST Incident Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to create incident",
      },
      { status: 500 },
    );
  }
}
