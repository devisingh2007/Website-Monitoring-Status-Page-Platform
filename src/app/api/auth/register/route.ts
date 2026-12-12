import { NextResponse } from "next/server";
import { z } from "zod";
import { CACHE_TAGS, revalidateCacheTags } from "@/lib/cache-tags";
import connectDB from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { consumeRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import {
  createAuthSessionResponse,
  createRateLimitResponse,
  emailFieldSchema,
  isDuplicateKeyError,
  parseJsonRequest,
} from "@/lib/auth/route-helpers";
import { enforceSameOrigin } from "@/lib/security/same-origin";
import User from "@/models/User";

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name cannot exceed 80 characters"),
  email: emailFieldSchema,
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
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

    const parsed = registerSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Invalid input data",
        },
        { status: 400 },
      );
    }

    const { name, email, password } = parsed.data;
    const clientIp = getClientIp(request);

    const ipRateLimit = await consumeRateLimit({
      scope: "register-ip",
      identifier: clientIp,
      limit: 5,
      windowMs: FIFTEEN_MINUTES_MS,
    });
    if (!ipRateLimit.allowed) {
      return createRateLimitResponse(ipRateLimit.retryAfterSeconds);
    }

    await connectDB();

    const existingUser = await User.findOne({ email }).select("_id").lean();
    if (existingUser) {
      // Security/UX tradeoff: returning a generic 400 avoids confirming whether
      // an email address is registered, while slightly increasing ambiguity for
      // users who forgot they already signed up.
      return NextResponse.json(
        {
          success: false,
          message:
            "Unable to complete registration. Please check your details or try signing in.",
        },
        { status: 400 },
      );
    }

    const passwordHash = await hashPassword(password);

    // Public signup always assigns the client role regardless of request payload
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: "client",
      isActive: true,
      tokenVersion: 0,
      lastLoginAt: new Date(),
    });

    revalidateCacheTags([CACHE_TAGS.users, CACHE_TAGS.adminOverview]);

    return createAuthSessionResponse({
      user,
      message: "Account created successfully",
      status: 201,
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Unable to complete registration. Please check your details or try signing in.",
        },
        { status: 400 },
      );
    }

    console.error("POST /api/auth/register Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to register account" },
      { status: 500 },
    );
  }
}
