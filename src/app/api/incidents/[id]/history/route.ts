import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { CACHE_TAGS, revalidateCacheTags } from "@/lib/cache-tags";
import connectDB from "@/lib/db";
import { requireAuth } from "@/lib/auth/guards";
import { enforceMutationRateLimit } from "@/lib/auth/rate-limit";
import { checkMonitorAccess } from "@/lib/auth/scoping";
import { enforceSameOrigin } from "@/lib/security/same-origin";
import Incident from "@/models/Incident";
import IncidentHistory from "@/models/IncidentHistory";
import { runWithOptionalTransaction } from "@/lib/with-optional-transaction";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const addUpdateSchema = z.object({
  message: z
    .string()
    .trim()
    .min(3, "Update message must be at least 3 characters")
    .max(1000, "Update message cannot exceed 1000 characters"),
  status: z
    .enum(["investigating", "identified", "monitoring", "resolved"])
    .nullable()
    .optional(),
});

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

    const incident = await Incident.findById(id).select("_id monitorId").lean();

    if (!incident) {
      return NextResponse.json(
        { success: false, message: "Incident not found" },
        { status: 404 },
      );
    }

    if (auth.user.role !== "admin") {
      const access = await checkMonitorAccess(auth.user, incident.monitorId);
      if (!access.exists || !access.allowed) {
        return NextResponse.json(
          {
            success: false,
            message: "Forbidden: You do not have access to this incident",
          },
          { status: 403 },
        );
      }
    }

    const updates = await IncidentHistory.find({
      incidentId: incident._id,
    })
      .select("incidentId message status createdAt updatedAt")
      .sort({ createdAt: 1 })
      .lean();

    return NextResponse.json(
      {
        success: true,
        count: updates.length,
        data: updates,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("GET Incident Updates history Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch incident update history",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request, { params }: RouteContext) {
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
      scope: "incident-history-create",
      identifier: auth.user.id,
      limit: 60,
      windowMs: 60_000,
    });
    if (rateLimitError) {
      return rateLimitError;
    }

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid incident ID" },
        { status: 400 },
      );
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

    const parsed = addUpdateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message ?? "Invalid update payload",
        },
        { status: 400 },
      );
    }

    await connectDB();

    const existingIncident = await Incident.findById(id)
      .select("_id monitorId")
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
            message: "Forbidden: You do not have permission to update this incident",
          },
          { status: 403 },
        );
      }
    }

    const { message, status } = parsed.data;

    const entry = await runWithOptionalTransaction(async (session) => {
      const incidentQuery = Incident.findById(id);
      const incident = session
        ? await incidentQuery.session(session)
        : await incidentQuery;

      if (!incident) {
        throw new Error("INCIDENT_NOT_FOUND");
      }

      if (status && incident.status !== status) {
        incident.status = status;
        incident.resolvedAt = status === "resolved" ? new Date() : null;
        await incident.save(session ? { session } : undefined);
      }

      const [created] = await IncidentHistory.create(
        [
          {
            incidentId: incident._id,
            message,
            status: status ?? null,
          },
        ],
        session ? { session } : undefined,
      );

      return created;
    });

    if (status) {
      revalidateCacheTags([
        CACHE_TAGS.incidents,
        CACHE_TAGS.dashboard,
        CACHE_TAGS.analytics,
        CACHE_TAGS.adminOverview,
      ]);
    }

    return NextResponse.json(
      {
        success: true,
        message: "Incident update posted successfully",
        data: entry,
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof Error && error.message === "INCIDENT_NOT_FOUND") {
      return NextResponse.json(
        { success: false, message: "Incident not found" },
        { status: 404 },
      );
    }

    console.error("POST Incident Update Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to post incident update",
      },
      { status: 500 },
    );
  }
}
