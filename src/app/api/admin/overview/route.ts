import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { requireAdmin } from "@/lib/auth/guards";
import { getAdminOverviewData } from "@/lib/queries/admin";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, max-age=0" };

export async function GET() {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) {
      return auth.response;
    }

    const data = await getAdminOverviewData();

    return NextResponse.json(
      {
        success: true,
        data,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("GET /api/admin/overview Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to load admin overview" },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
