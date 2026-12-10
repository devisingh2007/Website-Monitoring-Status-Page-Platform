import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { requireAuth } from "@/lib/auth/guards";
import { getDashboardData } from "@/lib/queries/dashboard";

export async function GET() {
  try {
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    const data = await getDashboardData(auth.user);

    return NextResponse.json(
      {
        success: true,
        data,
      },
      { status: 200 },
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("Dashboard GET Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to load dashboard data",
      },
      { status: 500 },
    );
  }
}
