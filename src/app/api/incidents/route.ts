import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { CACHE_TAGS, revalidateCacheTags } from "@/lib/cache-tags";
import connectDB from "@/lib/db";
import { requireAuth } from "@/lib/auth/guards";
import { enforceMutationRateLimit } from "@/lib/auth/rate-limit";
import { checkMonitorAccess } from "@/lib/auth/scoping";
import { getIncidentsList } from "@/lib/queries/incidents";
import { enforceSameOrigin } from "@/lib/security/same-origin";
import { createIncidentSchema } from "@/lib/validation/incidents";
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

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid JSON body" },
        { status: 400 },
      );
    }

    const parsed = createIncidentSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message:
            parsed.error.issues[0]?.message ||
            "monitorId, title, description and severity are required",
        },
        { status: 400 },
      );
    }

    const {
      monitorId,
      title,
      description,
      severity: validatedSeverity,
      status: validatedStatus,
    } = parsed.data;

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
          message:
            "Forbidden: You do not have permission to create incidents for this monitor",
        },
        { status: 403 },
      );
    }

    const createdIncident = await runWithOptionalTransaction(
      async (session) => {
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
      },
    );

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
