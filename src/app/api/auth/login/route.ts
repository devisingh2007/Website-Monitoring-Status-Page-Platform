import { NextResponse, after } from "next/server";
import { z } from "zod";
import connectDB from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import { consumeRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import {
  createAuthSessionResponse,
  createRateLimitResponse,
  emailFieldSchema,
  parseJsonRequest,
} from "@/lib/auth/route-helpers";
import { enforceSameOrigin } from "@/lib/security/same-origin";
import User from "@/models/User";

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
const DUMMY_PASSWORD_HASH = `scrypt$${"0".repeat(32)}$${"0".repeat(128)}`;

const loginSchema = z.object({
  email: emailFieldSchema,
  password: z
    .string()
    .min(1, "Password is required")
    .max(128, "Password cannot exceed 128 characters"),
});

export async function POST(request: Request) {
  try {
    const csrfError = enforceSameOrigin(request);
    if (csrfError) {
      return csrfError;
    }

    const bodyResult = await parseJsonRequest(request);
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const parsed = loginSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Invalid credentials",
        },
        { status: 400 },
      );
    }

    const { email, password } = parsed.data;
    const clientIp = getClientIp(request);

    const [ipRateLimit, accountRateLimit] = await Promise.all([
      consumeRateLimit({
        scope: "login-ip",
        identifier: clientIp,
        limit: 25,
        windowMs: FIFTEEN_MINUTES_MS,
      }),
      consumeRateLimit({
        scope: "login-account",
        identifier: `${clientIp}:${email}`,
        limit: 8,
        windowMs: FIFTEEN_MINUTES_MS,
      }),
    ]);

    if (!ipRateLimit.allowed) {
      return createRateLimitResponse(ipRateLimit.retryAfterSeconds);
    }

    if (!accountRateLimit.allowed) {
      return createRateLimitResponse(accountRateLimit.retryAfterSeconds);
    }

    await connectDB();

    const user = await User.findOne({ email }).select("+passwordHash");
    const isPasswordValid = await verifyPassword(
      password,
      user ? user.passwordHash : DUMMY_PASSWORD_HASH,
    );

    if (!user || !isPasswordValid) {
      return NextResponse.json(
        { success: false, message: "Invalid email or password" },
        { status: 401 },
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        {
          success: false,
          message: "Your account has been disabled. Contact support.",
        },
        { status: 403 },
      );
    }

    const userId = user._id;
    after(async () => {
      try {
        await connectDB();
        await User.updateOne(
          { _id: userId },
          { $set: { lastLoginAt: new Date() } },
        );
      } catch (err) {
        console.error("Failed to update lastLoginAt:", err);
      }
    });

    return createAuthSessionResponse({
      user,
      message: "Logged in successfully",
      status: 200,
    });
  } catch (error) {
    console.error("POST /api/auth/login Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to log in" },
      { status: 500 },
    );
  }
}
