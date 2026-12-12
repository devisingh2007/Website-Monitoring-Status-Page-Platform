import "server-only";
import { cache } from "react";
import mongoose from "mongoose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import User, { type UserRole } from "@/models/User";
import { AUTH_COOKIE_NAME, verifySessionToken } from "./session";

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
}

export type AuthGuardResult =
  | { ok: true; user: AuthenticatedUser }
  | { ok: false; response: NextResponse };

/**
 * Resolves and caches the current authenticated user for the duration of a server request.
 */
export const getCurrentUser = cache(
  async function getCurrentUser(): Promise<AuthenticatedUser | null> {
    const cookieStore = await cookies();
    const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;

    const payload = await verifySessionToken(token);
    if (!payload || !mongoose.Types.ObjectId.isValid(payload.sub)) {
      return null;
    }

    await connectDB();

    const user = await User.findById(payload.sub)
      .select("name email role isActive tokenVersion")
      .lean();

    if (
      !user ||
      !user.isActive ||
      (user.tokenVersion ?? 0) !== payload.tokenVersion
    ) {
      return null;
    }

    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
    };
  },
);

export async function requireAuth(): Promise<AuthGuardResult> {
  const user = await getCurrentUser();

  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: "Unauthorized: Please log in to continue" },
        { status: 401 },
      ),
    };
  }

  return { ok: true, user };
}

export async function requireAdmin(): Promise<AuthGuardResult> {
  const auth = await requireAuth();
  if (!auth.ok) {
    return auth;
  }

  if (auth.user.role !== "admin") {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: "Forbidden: Admin access required" },
        { status: 403 },
      ),
    };
  }

  return auth;
}

/**
 * Enforces authentication and role isolation for Server Component pages.
 */
export async function requirePageUser(
  requiredRole: UserRole,
): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role !== requiredRole) {
    redirect(user.role === "admin" ? "/admin" : "/dashboard");
  }

  return user;
}
