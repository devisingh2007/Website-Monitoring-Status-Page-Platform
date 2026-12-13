import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { CACHE_TAGS, revalidateCacheTags } from "@/lib/cache-tags";
import connectDB from "@/lib/db";
import { requireAuth } from "@/lib/auth/guards";
import { enforceMutationRateLimit } from "@/lib/auth/rate-limit";
import { parseJsonRequest } from "@/lib/auth/route-helpers";
import { checkMonitorAccess } from "@/lib/auth/scoping";
import { getIncidentDetails } from "@/lib/queries/incidents";
import { enforceSameOrigin } from "@/lib/security/same-origin";
import { updateIncidentSchema } from "@/lib/validation/incidents";
import Incident from "@/models/Incident";
import IncidentHistory from "@/models/IncidentHistory";
import { runWithOptionalTransaction } from "@/lib/with-optional-transaction";

type RouteContext = {
  params: Promise<{ id: string }>;
};

type IncidentStatus =
  "investigating" | "identified" | "monitoring" | "resolved";

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    const { id } = await params;
    const result = await getIncidentDetails(auth.user, id, false);

    if (!result.ok) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: result.status },
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: result.incident,
      },
      { status: 200 },
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("GET Incident By ID Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch incident",
      },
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
      scope: "incidents-update",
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
        { success: false, message: "Invalid incident ID" },
        { status: 400 },
      );
    }

    const bodyResult = await parseJsonRequest(request);
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const parsed = updateIncidentSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Invalid request body",
        },
        { status: 400 },
      );
    }

    const {
      title: validatedTitle,
      description: validatedDescription,
      severity: validatedSeverity,
      status: validatedStatus,
    } = parsed.data;

    const existingIncident = await Incident.findById(id)
      .select("monitorId")
      .lean();

    if (!existingIncident) {
      return NextResponse.json(
        { success: false, message: "Incident not found" },
        { status: 404 },
      );
    }

    if (auth.user.role !== "admin") {
      const access = await checkMonitorAccess(
        auth.user,
        existingIncident.monitorId,
      );
      if (!access.exists || !access.allowed) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Forbidden: You do not have permission to edit this incident",
          },
          { status: 403 },
        );
      }
    }

    const updatedIncident = await runWithOptionalTransaction(
      async (session) => {
        const sessionOption = session ? { session } : undefined;
        const incident = await Incident.findById(id, null, sessionOption);

        if (!incident) {
          throw new Error("INCIDENT_NOT_FOUND");
        }

        const historyEntries: {
          incidentId: mongoose.Types.ObjectId;
          message: string;
          status: IncidentStatus | null;
        }[] = [];

        let statusChanged = false;

        if (validatedTitle !== undefined && incident.title !== validatedTitle) {
          incident.title = validatedTitle;
          historyEntries.push({
            incidentId: incident._id,
            message: `Title updated: ${validatedTitle}`,
            status: null,
          });
        }

        if (
          validatedDescription !== undefined &&
          incident.description !== validatedDescription
        ) {
          incident.description = validatedDescription;
          historyEntries.push({
            incidentId: incident._id,
            message: "Incident description updated",
            status: null,
          });
        }

        if (
          validatedSeverity !== undefined &&
          incident.severity !== validatedSeverity
        ) {
          const previousSeverity = incident.severity;
          incident.severity = validatedSeverity;
          historyEntries.push({
            incidentId: incident._id,
            message: `Severity changed: ${previousSeverity} → ${validatedSeverity}`,
            status: null,
          });
        }

        if (
          validatedStatus !== undefined &&
          incident.status !== validatedStatus
        ) {
          const previousStatus = incident.status;
          incident.status = validatedStatus;
          statusChanged = true;
          historyEntries.push({
            incidentId: incident._id,
            message: `Status changed: ${previousStatus} → ${validatedStatus}`,
            status: validatedStatus,
          });
        }

        if (statusChanged) {
          incident.resolvedAt =
            incident.status === "resolved" ? new Date() : null;
        }

        if (historyEntries.length > 0) {
          await incident.save(sessionOption);
          await IncidentHistory.create(historyEntries, sessionOption);
        }

        return incident;
      },
    );

    revalidateCacheTags([
      CACHE_TAGS.incidents,
      CACHE_TAGS.dashboard,
      CACHE_TAGS.analytics,
      CACHE_TAGS.adminOverview,
      CACHE_TAGS.statusPages,
    ]);

    return NextResponse.json(
      {
        success: true,
        message: "Incident updated successfully",
        data: updatedIncident,
      },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof Error && error.message === "INCIDENT_NOT_FOUND") {
      return NextResponse.json(
        { success: false, message: "Incident not found" },
        { status: 404 },
      );
    }

    console.error("PATCH Incident Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update incident",
      },
      { status: 500 },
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

    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    const rateLimitError = await enforceMutationRateLimit({
      scope: "incidents-delete",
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
          message: "Invalid incident ID",
        },
        { status: 400 },
      );
    }

    const incident = await Incident.findById(id).select("_id monitorId").lean();

    if (!incident) {
      return NextResponse.json(
        {
          success: false,
          message: "Incident not found",
        },
        { status: 404 },
      );
    }

    if (auth.user.role !== "admin") {
      const access = await checkMonitorAccess(auth.user, incident.monitorId);
      if (!access.exists || !access.allowed) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Forbidden: You do not have permission to delete this incident",
          },
          { status: 403 },
        );
      }
    }

    await runWithOptionalTransaction(async (session) => {
      const sessionOption = session ? { session } : undefined;
      await IncidentHistory.deleteMany(
        { incidentId: incident._id },
        sessionOption,
      );
      await Incident.findByIdAndDelete(id, sessionOption);
    });

    revalidateCacheTags([
      CACHE_TAGS.incidents,
      CACHE_TAGS.dashboard,
      CACHE_TAGS.analytics,
      CACHE_TAGS.adminOverview,
      CACHE_TAGS.statusPages,
    ]);

    return NextResponse.json(
      {
        success: true,
        message: "Incident and its updates history deleted successfully",
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("DELETE Incident Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to delete incident",
      },
      { status: 500 },
    );
  }
}
