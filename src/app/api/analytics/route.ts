import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guards";
import { getAnalyticsData } from "@/lib/queries/analytics";

export async function GET(request: Request) {
  try {
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    const { searchParams } = new URL(request.url);
    const result = await getAnalyticsData(auth.user, {
      range: searchParams.get("range"),
      projectId: searchParams.get("projectId"),
      monitorId: searchParams.get("monitorId"),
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
        data: result.data,
      },
      { status: 200 },
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("GET Analytics Error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load analytics data" },
      { status: 500 },
    );
  }
}
