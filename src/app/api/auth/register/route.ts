import { NextResponse } from "next/server";
import { z } from "zod";
import connectDB from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import {
  getSessionCookieOptions,
  signSessionToken,
} from "@/lib/auth/session";
import { User } from "@/models";

const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name cannot exceed 80 characters"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "Email cannot exceed 254 characters")
    .refine(
      (value) => z.email().safeParse(value).success,
      "Please enter a valid email address",
    ),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password cannot exceed 128 characters"),
});

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid JSON request body" },
        { status: 400 },
      );
    }

    const parsed = registerSchema.safeParse(body);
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

    await connectDB();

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

    // Public signup always assigns the client role regardless of request payload
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: "client",
      isActive: true,
      lastLoginAt: new Date(),
    });

    const token = await signSessionToken({
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
      tokenVersion: user.tokenVersion ?? 0,
    });

    const response = NextResponse.json(
      {
        success: true,
        message: "Account created successfully",
        data: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
          isActive: user.isActive,
        },
      },
      {
        status: 201,
        headers: { "Cache-Control": "no-store, max-age=0" },
      },
    );

    response.cookies.set({
      ...getSessionCookieOptions(),
      value: token,
    });

    return response;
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

    console.error("POST /api/auth/register Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to register account" },
      { status: 500 },
    );
  }
}
