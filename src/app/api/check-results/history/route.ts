import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guards";
import { getCheckHistoryData } from "@/lib/queries/history";

export async function GET(request: Request) {
  try {
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    const { searchParams } = new URL(request.url);
    const result = await getCheckHistoryData(auth.user, {
      page: Number(searchParams.get("page") || 1),
      limit: Number(searchParams.get("limit") || 25),
      monitorId: searchParams.get("monitorId"),
      status: searchParams.get("status"),
      range: searchParams.get("range") || "7d",
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: result.status },
      );
    }

    return NextResponse.json({
      success: true,
      data: result.data,
      monitors: result.monitors,
      pagination: result.pagination,
      summary: result.summary,
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("GET Check History Error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to fetch check history" },
      { status: 500 },
    );
  }
}
