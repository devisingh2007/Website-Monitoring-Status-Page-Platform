import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import { requireAuth } from "@/lib/auth/guards";
import { getMonitorCheckResults } from "@/lib/queries/check-results";
import CheckResult from "@/models/CheckResult";
import Monitor from "@/models/Monitor";
import { verifyCronHeaderSecret } from "@/lib/monitoring/cron-auth";

export async function GET(request: Request) {
  try {
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    const { searchParams } = new URL(request.url);
    const result = await getMonitorCheckResults(auth.user, {
      monitorId: searchParams.get("monitorId"),
      page: Number(searchParams.get("page") || 1),
      limit: Number(searchParams.get("limit") || 10),
      range: searchParams.get("range"),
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
    console.error("GET Check Results Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to fetch check results" },
      { status: 500 },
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
