import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import { requireAuth } from "@/lib/auth/guards";
import {
  checkMonitorAccess,
  getAccessibleMonitorIds,
} from "@/lib/auth/scoping";
import { Incident, IncidentHistory } from "@/models";
import { runWithOptionalTransaction } from "@/lib/with-optional-transaction";

export async function GET(request: Request) {
  try {
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    const { searchParams } = new URL(request.url);

    const monitorId = searchParams.get("monitorId");
    const status = searchParams.get("status");
    const severity = searchParams.get("severity");
    const countOnly = searchParams.get("countOnly") === "true";

    const page = Number(searchParams.get("page") || 1);
    const limit = Number(searchParams.get("limit") || 10);

    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 100
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid pagination parameters" },
        { status: 400 },
      );
    }

    if (monitorId && !mongoose.Types.ObjectId.isValid(monitorId)) {
      return NextResponse.json(
        { success: false, message: "Invalid monitor ID" },
        { status: 400 },
      );
    }

    const allowedStatuses = [
      "investigating",
      "identified",
      "monitoring",
      "resolved",
      "open",
    ];

    if (status && !allowedStatuses.includes(status)) {
      return NextResponse.json(
        { success: false, message: "Invalid incident status" },
        { status: 400 },
      );
    }

    const allowedSeverities = ["minor", "major", "critical"];

    if (severity && !allowedSeverities.includes(severity)) {
      return NextResponse.json(
        { success: false, message: "Invalid incident severity" },
        { status: 400 },
      );
    }

    await connectDB();

    const filter: Record<string, unknown> = {};

    if (monitorId) {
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
            message: "Forbidden: You do not have access to this monitor's incidents",
          },
          { status: 403 },
        );
      }
      filter.monitorId = new mongoose.Types.ObjectId(monitorId);
    } else {
      const accessibleMonitorIds = await getAccessibleMonitorIds(auth.user);
      if (accessibleMonitorIds !== null) {
        if (accessibleMonitorIds.length === 0) {
          return NextResponse.json(
            {
              success: true,
              pagination: {
                total: 0,
                page,
                limit,
                totalPages: 0,
              },
              data: [],
            },
            { status: 200 },
          );
        }
        filter.monitorId = { $in: accessibleMonitorIds };
      }
    }

    if (status === "open") {
      filter.status = { $in: ["investigating", "identified", "monitoring"] };
    } else if (status) {
      filter.status = status;
    }
    if (severity) filter.severity = severity;

    if (countOnly) {
      const total = await Incident.countDocuments(filter);
      return NextResponse.json(
        {
          success: true,
          pagination: {
            total,
            page: 1,
            limit: 1,
            totalPages: Math.ceil(total),
          },
          data: [],
        },
        { status: 200 },
      );
    }

    const skip = (page - 1) * limit;

    const [incidents, total] = await Promise.all([
      Incident.find(filter)
        .select(
          "monitorId title description status severity isManual startedAt resolvedAt createdAt updatedAt",
        )
        .populate("monitorId", "name url type status")
        .sort({ startedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      Incident.countDocuments(filter),
    ]);

    return NextResponse.json(
      {
        success: true,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
        data: incidents,
      },
      { status: 200 },
    );
  } catch (error) {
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
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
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
