import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import { getServerEnv } from "@/lib/env";
import { consumeRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import {
  createRateLimitResponse,
  parseJsonRequest,
} from "@/lib/auth/route-helpers";
import { sendPasswordResetEmail } from "@/lib/notifications";
import { enforceSameOrigin } from "@/lib/security/same-origin";
import { forgotPasswordSchema } from "@/lib/validation/auth";
import PasswordResetToken from "@/models/PasswordResetToken";
import User from "@/models/User";

const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

const GENERIC_SUCCESS_MESSAGE =
  "If an account with that email exists, password reset instructions have been sent.";

export async function POST(request: Request) {
  try {
    const csrfError = enforceSameOrigin(request);
    if (csrfError) return csrfError;

    const ip = getClientIp(request);
    const bodyResult = await parseJsonRequest(request);
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const parsed = forgotPasswordSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message:
            parsed.error.issues[0]?.message || "Please enter a valid email.",
        },
        { status: 400 },
      );
    }

    await connectDB();

    const [ipLimit, emailLimit] = await Promise.all([
      consumeRateLimit({
        scope: "auth:forgot-ip",
        identifier: ip,
        limit: 8,
        windowMs: RATE_LIMIT_WINDOW_MS,
      }),
      consumeRateLimit({
        scope: "auth:forgot-email",
        identifier: parsed.data.email,
        limit: 4,
        windowMs: RATE_LIMIT_WINDOW_MS,
      }),
    ]);

    if (!ipLimit.allowed) {
      return createRateLimitResponse(ipLimit.retryAfterSeconds);
    }

    if (!emailLimit.allowed) {
      return createRateLimitResponse(emailLimit.retryAfterSeconds);
    }

    const user = await User.findOne({
      email: parsed.data.email,
      isActive: true,
    })
      .select("_id email")
      .lean();

    if (user) {
      const rawToken = randomBytes(32).toString("hex");
      const tokenHash = createHash("sha256").update(rawToken).digest("hex");
      const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

      await PasswordResetToken.deleteMany({
        userId: user._id,
        usedAt: null,
      });

      await PasswordResetToken.create({
        userId: user._id,
        tokenHash,
        expiresAt,
        usedAt: null,
      });

      const appUrl = getServerEnv().NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
      const resetUrl = `${appUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;

      // Non-blocking delivery preserves consistent response timing to mitigate account enumeration
      void sendPasswordResetEmail(user.email, resetUrl).catch((err) => {
        console.error("[auth:forgot-password] Reset email failed:", err);
      });
    }

    return NextResponse.json({
      success: true,
      message: GENERIC_SUCCESS_MESSAGE,
    });
  } catch (error) {
    console.error("[auth:forgot-password] Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Unable to process password reset request.",
      },
      { status: 500 },
    );
  }
}
