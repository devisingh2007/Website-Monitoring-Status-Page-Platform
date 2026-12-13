import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { consumeRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import {
  createRateLimitResponse,
  parseJsonRequest,
} from "@/lib/auth/route-helpers";
import { enforceSameOrigin } from "@/lib/security/same-origin";
import { resetPasswordSchema } from "@/lib/validation/auth";
import PasswordResetToken from "@/models/PasswordResetToken";
import User from "@/models/User";

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

export async function POST(request: Request) {
  try {
    const csrfError = enforceSameOrigin(request);
    if (csrfError) return csrfError;

    const ip = getClientIp(request);
    await connectDB();

    const rateLimit = await consumeRateLimit({
      scope: "auth:reset-ip",
      identifier: ip,
      limit: 10,
      windowMs: RATE_LIMIT_WINDOW_MS,
    });

    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit.retryAfterSeconds);
    }

    const bodyResult = await parseJsonRequest(request);
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const parsed = resetPasswordSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message:
            parsed.error.issues[0]?.message || "Invalid password reset input.",
        },
        { status: 400 },
      );
    }

    const tokenHash = createHash("sha256")
      .update(parsed.data.token)
      .digest("hex");
    const now = new Date();

    const tokenDoc = await PasswordResetToken.findOneAndUpdate(
      {
        tokenHash,
        usedAt: null,
        expiresAt: { $gt: now },
      },
      {
        $set: { usedAt: now },
      },
      { returnDocument: "after" },
    ).lean();

    if (!tokenDoc) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid or expired password reset link.",
        },
        { status: 400 },
      );
    }

    const newPasswordHash = await hashPassword(parsed.data.newPassword);

    const updatedUser = await User.findOneAndUpdate(
      { _id: tokenDoc.userId, isActive: true },
      {
        $set: { passwordHash: newPasswordHash },
        $inc: { tokenVersion: 1 },
      },
      { returnDocument: "after", projection: { _id: 1 } },
    ).lean();

    if (!updatedUser) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid or expired password reset link.",
        },
        { status: 400 },
      );
    }

    await PasswordResetToken.deleteMany({ userId: updatedUser._id });

    return NextResponse.json({
      success: true,
      message: "Your password has been updated. You can now sign in.",
    });
  } catch (error) {
    console.error("[auth:reset-password] Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Unable to reset password.",
      },
      { status: 500 },
    );
  }
}
