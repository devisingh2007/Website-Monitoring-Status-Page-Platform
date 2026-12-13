import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import { requireAuth } from "@/lib/auth/guards";
import { getMonitorCheckResults } from "@/lib/queries/check-results";
import { createCheckResultSchema } from "@/lib/validation/check-results";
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

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid JSON body" },
        { status: 400 },
      );
    }

    const parsed = createCheckResultSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message:
            parsed.error.issues[0]?.message || "Invalid check result payload",
        },
        { status: 400 },
      );
    }

    const { monitorId, status, statusCode, responseTime, errorMessage } =
      parsed.data;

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
