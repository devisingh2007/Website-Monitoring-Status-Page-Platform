import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/guards";
import { enforceMutationRateLimit } from "@/lib/auth/rate-limit";
import {
  createAuthSessionResponse,
  parseJsonRequest,
} from "@/lib/auth/route-helpers";
import { enforceSameOrigin } from "@/lib/security/same-origin";
import User from "@/models/User";

const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name cannot exceed 80 characters"),
});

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

export async function PATCH(request: Request) {
  try {
    const csrfError = enforceSameOrigin(request);
    if (csrfError) {
      return csrfError;
    }

    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    const rateLimitError = await enforceMutationRateLimit({
      scope: "profile-update",
      identifier: auth.user.id,
      limit: 20,
      windowMs: 60_000,
    });
    if (rateLimitError) {
      return rateLimitError;
    }

    const bodyResult = await parseJsonRequest(request);
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const parsed = updateProfileSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Invalid profile data",
        },
        { status: 400 },
      );
    }

    const updatedUser = await User.findOneAndUpdate(
      { _id: auth.user.id, isActive: true },
      { $set: { name: parsed.data.name } },
      { returnDocument: "after", runValidators: true },
    ).select("-passwordHash");

    if (!updatedUser) {
      return NextResponse.json(
        { success: false, message: "Unauthorized: Account unavailable" },
        { status: 401 },
      );
    }

    return createAuthSessionResponse({
      user: updatedUser,
      message: "Profile updated successfully",
      status: 200,
    });
  } catch (error) {
    console.error("PATCH /api/auth/me Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to update profile" },
      { status: 500 },
    );
  }
}
