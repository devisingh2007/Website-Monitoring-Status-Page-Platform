import mongoose from "mongoose";
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guards";
import { checkMonitorAccess } from "@/lib/auth/scoping";
import connectDB from "@/lib/db";
import {
  getMonitorAnalytics,
  isMonitorAnalyticsRange,
} from "@/lib/queries/monitor-analytics";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(request: Request, { params }: RouteContext) {
  try {
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid monitor ID" },
        { status: 400 },
      );
    }

    const { searchParams } = new URL(request.url);
    const rangeParam = searchParams.get("range") || "24h";
    if (!isMonitorAnalyticsRange(rangeParam)) {
      return NextResponse.json(
        { success: false, message: "Invalid range" },
        { status: 400 },
      );
    }

    await connectDB();

    const access = await checkMonitorAccess(auth.user, id);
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
            "Forbidden: You do not have access to this monitor's analytics",
        },
        { status: 403 },
      );
    }

    const analytics = await getMonitorAnalytics(id, rangeParam);

    return NextResponse.json(
      {
        success: true,
        data: analytics,
      },
      { status: 200 },
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("GET Monitor Analytics Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch monitor analytics",
      },
      { status: 500 },
    );
  }
}
