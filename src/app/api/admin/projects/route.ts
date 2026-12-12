import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { requireAdmin } from "@/lib/auth/guards";
import { getAdminProjectsData } from "@/lib/queries/admin";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, max-age=0" };

export async function GET(request: Request) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) {
      return auth.response;
    }

    const { searchParams } = new URL(request.url);
    const includeOwners = searchParams.get("includeOwners") !== "false";

    const result = await getAdminProjectsData({
      search: searchParams.get("search") ?? "",
      owner: searchParams.get("owner") || "all",
      status: searchParams.get("status") || "all",
      page: Number(searchParams.get("page") || 1),
      limit: Number(searchParams.get("limit") || 20),
      includeOwners,
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: result.status, headers: NO_STORE_HEADERS },
      );
    }

    return NextResponse.json(
      {
        success: true,
        pagination: result.pagination,
        ...(result.owners ? { owners: result.owners } : {}),
        data: result.data,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("GET /api/admin/projects Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to load projects" },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
