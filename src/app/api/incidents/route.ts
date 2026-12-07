import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import { Incident, Monitor, IncidentHistory } from "@/models";
import { runWithOptionalTransaction } from "@/lib/with-optional-transaction";

export async function GET(request: Request) {
  try {
    await connectDB();
    const { searchParams } = new URL(request.url);

    const monitorId = searchParams.get("monitorId");
    const status = searchParams.get("status");
    const severity = searchParams.get("severity");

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

    const filter: Record<string, unknown> = {};

    if (monitorId) {
      filter.monitorId = new mongoose.Types.ObjectId(monitorId);
    }

    if (status) filter.status = status;
    if (severity) filter.severity = severity;

    const skip = (page - 1) * limit;

    const [incidents, total] = await Promise.all([
      Incident.find(filter)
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
    await connectDB();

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

    const monitor = await Monitor.findById(monitorId);

    if (!monitor) {
      return NextResponse.json(
        { success: false, message: "Monitor not found" },
        { status: 404 },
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
