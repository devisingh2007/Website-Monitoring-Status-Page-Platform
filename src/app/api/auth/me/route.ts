import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guards";

export async function GET() {
  try {
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    return NextResponse.json(
      {
        success: true,
        data: auth.user,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store, max-age=0" },
      },
    );
  } catch (error) {
    console.error("GET /api/auth/me Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to load current user" },
      { status: 500 },
    );
  }
}
