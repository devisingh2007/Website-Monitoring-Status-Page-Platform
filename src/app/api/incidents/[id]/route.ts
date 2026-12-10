import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import { requireAuth } from "@/lib/auth/guards";
import { parseJsonRequest } from "@/lib/auth/route-helpers";
import { checkMonitorAccess, canAccessProjectById } from "@/lib/auth/scoping";
import { Incident, IncidentHistory } from "@/models";
import { runWithOptionalTransaction } from "@/lib/with-optional-transaction";

type RouteContext = {
  params: Promise<{ id: string }>;
};

type IncidentStatus =
  | "investigating"
  | "identified"
  | "monitoring"
  | "resolved";
type IncidentSeverity = "minor" | "major" | "critical";

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    await connectDB();

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid incident ID" },
        { status: 400 },
      );
    }

    const incident = await Incident.findById(id)
      .populate("monitorId", "name url type status projectId")
      .lean();

    if (!incident) {
      return NextResponse.json(
        { success: false, message: "Incident not found" },
        { status: 404 },
      );
    }

    if (auth.user.role !== "admin") {
      const populatedMonitor = incident.monitorId as unknown as
        | { _id?: mongoose.Types.ObjectId; projectId?: mongoose.Types.ObjectId }
        | mongoose.Types.ObjectId
        | null;

      let allowed = false;
      if (
        populatedMonitor &&
        typeof populatedMonitor === "object" &&
        "projectId" in populatedMonitor &&
        populatedMonitor.projectId
      ) {
        allowed = await canAccessProjectById(auth.user, populatedMonitor.projectId);
      } else if (populatedMonitor) {
        const rawMonitorId =
          typeof populatedMonitor === "object" && "_id" in populatedMonitor && populatedMonitor._id
            ? populatedMonitor._id
            : populatedMonitor;
        const access = rawMonitorId
          ? await checkMonitorAccess(auth.user, rawMonitorId.toString())
          : { exists: false as const };
        allowed = access.exists && access.allowed;
      }

      if (!allowed) {
        return NextResponse.json(
          {
            success: false,
            message: "Forbidden: You do not have access to this incident",
          },
          { status: 403 },
        );
      }
    }

    return NextResponse.json(
      {
        success: true,
        data: incident,
      },
      { status: 200 },
    );
  } catch (error) {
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
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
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

    if (
      !bodyResult.data ||
      typeof bodyResult.data !== "object" ||
      Array.isArray(bodyResult.data)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid request body" },
        { status: 400 },
      );
    }

    const body = bodyResult.data as Record<string, unknown>;

    const allowedFields = ["title", "description", "severity", "status"];
    const hasAllowedField = allowedFields.some((field) =>
      Object.prototype.hasOwnProperty.call(body, field),
    );

    if (!hasAllowedField) {
      return NextResponse.json(
        { success: false, message: "No valid fields provided" },
        { status: 400 },
      );
    }

    let validatedTitle: string | undefined;
    if (Object.prototype.hasOwnProperty.call(body, "title")) {
      if (
        typeof body.title !== "string" ||
        body.title.trim().length < 3 ||
        body.title.trim().length > 150
      ) {
        return NextResponse.json(
          { success: false, message: "Invalid incident title" },
          { status: 400 },
        );
      }
      validatedTitle = body.title.trim();
    }

    let validatedDescription: string | undefined;
    if (Object.prototype.hasOwnProperty.call(body, "description")) {
      if (
        typeof body.description !== "string" ||
        body.description.trim().length < 3 ||
        body.description.trim().length > 1000
      ) {
        return NextResponse.json(
          { success: false, message: "Invalid description" },
          { status: 400 },
        );
      }
      validatedDescription = body.description.trim();
    }

    const severities: readonly IncidentSeverity[] = [
      "minor",
      "major",
      "critical",
    ];
    let validatedSeverity: IncidentSeverity | undefined;
    if (Object.prototype.hasOwnProperty.call(body, "severity")) {
      const matched = severities.find((s) => s === body.severity);
      if (!matched) {
        return NextResponse.json(
          { success: false, message: "Invalid severity" },
          { status: 400 },
        );
      }
      validatedSeverity = matched;
    }

    const statuses: readonly IncidentStatus[] = [
      "investigating",
      "identified",
      "monitoring",
      "resolved",
    ];
    let validatedStatus: IncidentStatus | undefined;
    if (Object.prototype.hasOwnProperty.call(body, "status")) {
      const matched = statuses.find((s) => s === body.status);
      if (!matched) {
        return NextResponse.json(
          { success: false, message: "Invalid incident status" },
          { status: 400 },
        );
      }
      validatedStatus = matched;
    }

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
            message: "Forbidden: You do not have permission to edit this incident",
          },
          { status: 403 },
        );
      }
    }

    const updatedIncident = await runWithOptionalTransaction(async (session) => {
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

      if (validatedStatus !== undefined && incident.status !== validatedStatus) {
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
    });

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

export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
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
