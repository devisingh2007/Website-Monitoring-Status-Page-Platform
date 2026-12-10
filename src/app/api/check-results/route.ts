import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import { requireAuth } from "@/lib/auth/guards";
import { checkMonitorAccess } from "@/lib/auth/scoping";
import CheckResult from "@/models/CheckResult";
import Monitor from "@/models/Monitor";
import { verifyCronHeaderSecret } from "@/lib/monitoring/cron-auth";

const RANGE_HOURS: Record<string, number> = {
  "24h": 24,
  "7d": 24 * 7,
  "30d": 24 * 30,
};

export async function GET(request: Request) {
  try {
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    const { searchParams } = new URL(request.url);

    const monitorId = searchParams.get("monitorId");
    const page = Number(searchParams.get("page") || 1);
    const limit = Number(searchParams.get("limit") || 10);
    const range = searchParams.get("range");

    if (!monitorId || !mongoose.Types.ObjectId.isValid(monitorId)) {
      return NextResponse.json(
        { success: false, message: "A valid monitorId is required" },
        { status: 400 },
      );
    }

    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 100
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid page or limit" },
        { status: 400 },
      );
    }

    if (range && !Object.hasOwn(RANGE_HOURS, range)) {
      return NextResponse.json(
        { success: false, message: "Invalid range" },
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
          message:
            "Forbidden: You do not have access to this monitor's check results",
        },
        { status: 403 },
      );
    }

    const filter: {
      monitorId: mongoose.Types.ObjectId;
      checkedAt?: { $gte: Date };
    } = { monitorId: new mongoose.Types.ObjectId(monitorId) };

    if (range) {
      filter.checkedAt = {
        $gte: new Date(Date.now() - RANGE_HOURS[range] * 60 * 60 * 1000),
      };
    }

    const skip = (page - 1) * limit;

    const [results, total] = await Promise.all([
      CheckResult.find(filter)
        .select("monitorId status statusCode responseTime errorMessage checkedAt")
        .sort({ checkedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      CheckResult.countDocuments(filter),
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
        data: results,
      },
      { status: 200 }
    );

  } catch (error) {
    console.error("GET Check Results Error:", error);

    return NextResponse.json({success: false,message: "Failed to fetch check results"},
      { status: 500 }
    );
  }
}




export async function POST(request: Request) {
  try {
    if (!verifyCronHeaderSecret(request)) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      );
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

    const { monitorId, status, statusCode, responseTime, errorMessage } = body;

    if (!monitorId || !status) {
      return NextResponse.json(
        { success: false, message: "monitorId and status are required" },
        { status: 400 },
      );
    }

    if (
      typeof monitorId !== "string" ||
      !mongoose.Types.ObjectId.isValid(monitorId)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid monitor ID" },
        { status: 400 },
      );
    }

    if (status !== "success" && status !== "failure") {
      return NextResponse.json(
        { success: false, message: "Invalid check status" },
        { status: 400 },
      );
    }

    if (
      statusCode !== undefined &&
      statusCode !== null &&
      (typeof statusCode !== "number" ||
        !Number.isInteger(statusCode) ||
        statusCode < 100 ||
        statusCode > 599)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid HTTP status code" },
        { status: 400 },
      );
    }

    if (
      responseTime !== undefined &&
      responseTime !== null &&
      (typeof responseTime !== "number" ||
        !Number.isFinite(responseTime) ||
        responseTime < 0)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid response time" },
        { status: 400 },
      );
    }

    if (
      errorMessage !== undefined &&
      errorMessage !== null &&
      typeof errorMessage !== "string"
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid error message" },
        { status: 400 },
      );
    }

    await connectDB();

    const monitorExists = await Monitor.exists({ _id: monitorId });

    if (!monitorExists) {
      return NextResponse.json(
        { success: false, message: "Monitor not found" },
        { status: 404 },
      );
    }

    const checkResult = await CheckResult.create({
      monitorId,
      status,
      statusCode: statusCode ?? null,
      responseTime: responseTime ?? null,
      errorMessage: errorMessage ?? "",
      checkedAt: new Date(),
    });

    return NextResponse.json(
      {
        success: true,
        message: "Check result created successfully",
        data: checkResult,
      },
      { status: 201 }
    );

  } catch (error) {
    console.error("POST Check Result Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to create check result"
      },
      { status: 500 }
    );
  }
}
