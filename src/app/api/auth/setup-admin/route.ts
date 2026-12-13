import { unstable_rethrow } from "next/navigation";
import { NextResponse, connection } from "next/server";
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
import { safeCompareSecrets } from "@/lib/monitoring/cron-auth";
import { getAdminSetupStatus } from "@/lib/queries/auth";
import { enforceSameOrigin } from "@/lib/security/same-origin";
import User from "@/models/User";

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
const NO_STORE_HEADERS = { "Cache-Control": "no-store, max-age=0" };

const setupAdminSchema = z.object({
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
  setupSecret: z.string().optional(),
});

export async function GET() {
  try {
    await connection();
    const status = await getAdminSetupStatus();

    return NextResponse.json(
      {
        success: true,
        data: status,
      },
      {
        status: 200,
        headers: NO_STORE_HEADERS,
      },
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("GET /api/auth/setup-admin Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to check admin setup status" },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}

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

    const parsed = setupAdminSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Invalid input data",
        },
        { status: 400 },
      );
    }

    const { name, email, password, setupSecret } = parsed.data;
    const clientIp = getClientIp(request);

    const ipRateLimit = await consumeRateLimit({
      scope: "setup-admin-ip",
      identifier: clientIp,
      limit: 5,
      windowMs: FIFTEEN_MINUTES_MS,
    });
    if (!ipRateLimit.allowed) {
      return createRateLimitResponse(ipRateLimit.retryAfterSeconds);
    }

    await connectDB();

    const adminExists = await User.exists({ role: "admin" });
    if (adminExists) {
      return NextResponse.json(
        {
          success: false,
          message: "Initial admin account already exists",
        },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    }

    const configuredSecret = process.env.ADMIN_SETUP_SECRET?.trim();
    if (process.env.NODE_ENV === "production" && !configuredSecret) {
      return NextResponse.json(
        {
          success: false,
          message: "ADMIN_SETUP_SECRET must be configured in production",
        },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    }

    if (
      configuredSecret &&
      !safeCompareSecrets(setupSecret, configuredSecret)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid admin setup secret" },
        { status: 401, headers: NO_STORE_HEADERS },
      );
    }

    const existingUser = await User.findOne({ email }).select("_id").lean();
    if (existingUser) {
      return NextResponse.json(
        {
          success: false,
          message: "An account with this email already exists",
        },
        { status: 409 },
      );
    }

    const passwordHash = await hashPassword(password);

    // Re-check immediately before insert to narrow concurrent setup races
    if (await User.exists({ role: "admin" })) {
      return NextResponse.json(
        {
          success: false,
          message: "Initial admin account already exists",
        },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    }

    const user = await User.create({
      name,
      email,
      passwordHash,
      role: "admin",
      isActive: true,
      tokenVersion: 0,
      lastLoginAt: new Date(),
    });

    revalidateCacheTags([
      CACHE_TAGS.adminSetup,
      CACHE_TAGS.users,
      CACHE_TAGS.adminOverview,
    ]);

    return createAuthSessionResponse({
      user,
      message: "Initial admin account created successfully",
      status: 201,
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return NextResponse.json(
        {
          success: false,
          message: "An account with this email already exists",
        },
        { status: 409 },
      );
    }

    console.error("POST /api/auth/setup-admin Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to create initial admin account" },
      { status: 500 },
    );
  }
}
