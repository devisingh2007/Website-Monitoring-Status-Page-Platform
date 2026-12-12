import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { z } from "zod";
import { CACHE_TAGS, revalidateCacheTags } from "@/lib/cache-tags";
import connectDB from "@/lib/db";
import { requireAdmin } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { enforceMutationRateLimit } from "@/lib/auth/rate-limit";
import {
  emailFieldSchema,
  isDuplicateKeyError,
  parseJsonRequest,
} from "@/lib/auth/route-helpers";
import { getAdminUsersData } from "@/lib/queries/admin";
import { enforceSameOrigin } from "@/lib/security/same-origin";
import User from "@/models/User";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, max-age=0" };

const createUserSchema = z.object({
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
  role: z.enum(["admin", "client"]).optional().default("client"),
  isActive: z.boolean().optional().default(true),
});

export async function GET(request: Request) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) {
      return auth.response;
    }

    const { searchParams } = new URL(request.url);
    const result = await getAdminUsersData({
      search: searchParams.get("search") ?? "",
      role: searchParams.get("role") || "all",
      status: searchParams.get("status") || "all",
      page: Number(searchParams.get("page") || 1),
      limit: Number(searchParams.get("limit") || 20),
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
        data: result.data,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("GET /api/admin/users Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to load users" },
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

    const auth = await requireAdmin();
    if (!auth.ok) {
      return auth.response;
    }

    const rateLimitError = await enforceMutationRateLimit({
      scope: "admin-users-create",
      identifier: auth.user.id,
      limit: 30,
      windowMs: 60_000,
    });
    if (rateLimitError) {
      return rateLimitError;
    }

    const bodyResult = await parseJsonRequest(request);
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const parsed = createUserSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Invalid user payload",
        },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    const { name, email, password, role, isActive } = parsed.data;

    await connectDB();

    const existing = await User.findOne({ email }).select("_id").lean();
    if (existing) {
      return NextResponse.json(
        {
          success: false,
          message: "An account with this email already exists",
        },
        { status: 409, headers: NO_STORE_HEADERS },
      );
    }

    const passwordHash = await hashPassword(password);

    const created = await User.create({
      name,
      email,
      passwordHash,
      role,
      isActive,
      tokenVersion: 0,
      lastLoginAt: null,
    });

    revalidateCacheTags([CACHE_TAGS.users, CACHE_TAGS.adminOverview]);

    return NextResponse.json(
      {
        success: true,
        message: "User account created successfully",
        data: {
          id: created._id.toString(),
          name: created.name,
          email: created.email,
          role: created.role,
          isActive: created.isActive,
          lastLoginAt: created.lastLoginAt,
          createdAt: created.createdAt,
          updatedAt: created.updatedAt,
          projectCount: 0,
          monitorCount: 0,
        },
      },
      { status: 201, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return NextResponse.json(
        {
          success: false,
          message: "An account with this email already exists",
        },
        { status: 409, headers: NO_STORE_HEADERS },
      );
    }

    console.error("POST /api/admin/users Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to create user account" },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
