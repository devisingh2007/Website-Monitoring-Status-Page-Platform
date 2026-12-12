import { NextResponse } from "next/server";
import { z } from "zod";
import connectDB from "@/lib/db";
import { requireAuth } from "@/lib/auth/guards";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { consumeRateLimit } from "@/lib/auth/rate-limit";
import {
  createAuthSessionResponse,
  createRateLimitResponse,
  parseJsonRequest,
} from "@/lib/auth/route-helpers";
import { enforceSameOrigin } from "@/lib/security/same-origin";
import User from "@/models/User";

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "Current password is required")
      .max(128, "Current password cannot exceed 128 characters"),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters")
      .max(128, "New password cannot exceed 128 characters"),
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    path: ["newPassword"],
    message: "New password must be different from current password",
  });

export async function POST(request: Request) {
  try {
    const csrfError = enforceSameOrigin(request);
    if (csrfError) {
      return csrfError;
    }

    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    const bodyResult = await parseJsonRequest(request);
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const parsed = changePasswordSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Invalid password data",
        },
        { status: 400 },
      );
    }

    const rateLimit = await consumeRateLimit({
      scope: "change-password",
      identifier: auth.user.id,
      limit: 5,
      windowMs: FIFTEEN_MINUTES_MS,
    });
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit.retryAfterSeconds);
    }

    await connectDB();

    const user = await User.findById(auth.user.id).select("+passwordHash");
    if (!user || !user.isActive) {
      return NextResponse.json(
        { success: false, message: "Unauthorized: Account unavailable" },
        { status: 401 },
      );
    }

    const { currentPassword, newPassword } = parsed.data;
    const isCurrentValid = await verifyPassword(
      currentPassword,
      user.passwordHash,
    );

    if (!isCurrentValid) {
      return NextResponse.json(
        { success: false, message: "Current password is incorrect" },
        { status: 401 },
      );
    }

    const newPasswordHash = await hashPassword(newPassword);

    const updatedUser = await User.findOneAndUpdate(
      { _id: user._id, isActive: true },
      {
        $set: { passwordHash: newPasswordHash },
        $inc: { tokenVersion: 1 },
      },
      { returnDocument: "after" },
    );

    if (!updatedUser) {
      return NextResponse.json(
        { success: false, message: "Unauthorized: Account unavailable" },
        { status: 401 },
      );
    }

    return createAuthSessionResponse({
      user: updatedUser,
      message:
        "Password updated successfully. All other sessions have been signed out.",
      status: 200,
    });
  } catch (error) {
    console.error("POST /api/auth/change-password Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to change password" },
      { status: 500 },
    );
  }
}
