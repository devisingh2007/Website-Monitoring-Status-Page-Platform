import { NextResponse } from "next/server";
import { z } from "zod";
import connectDB from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import {
  getSessionCookieOptions,
  signSessionToken,
} from "@/lib/auth/session";
import { User } from "@/models";

const loginSchema = z.object({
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
    .min(1, "Password is required")
    .max(128, "Password cannot exceed 128 characters"),
});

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

    const parsed = loginSchema.safeParse(body);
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

    await connectDB();

    const user = await User.findOne({ email }).select("+passwordHash");
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Invalid email or password" },
        { status: 401 },
      );
    }

    const isPasswordValid = await verifyPassword(password, user.passwordHash);
    if (!isPasswordValid) {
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

    await User.updateOne(
      { _id: user._id },
      { $set: { lastLoginAt: new Date() } },
    );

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
        message: "Logged in successfully",
        data: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
          isActive: user.isActive,
        },
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store, max-age=0" },
      },
    );

    response.cookies.set({
      ...getSessionCookieOptions(),
      value: token,
    });

    return response;
  } catch (error) {
    console.error("POST /api/auth/login Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to log in" },
      { status: 500 },
    );
  }
}
