import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionCookieOptions, signSessionToken } from "@/lib/auth/session";
import type { UserRole } from "@/models/User";

export const emailFieldSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Email cannot exceed 254 characters")
  .refine(
    (value) => z.email().safeParse(value).success,
    "Please enter a valid email address",
  );

export interface SessionUserRecord {
  _id: { toString(): string };
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  tokenVersion?: number;
}

export async function parseJsonRequest(
  request: Request,
): Promise<
  { ok: true; data: unknown } | { ok: false; response: NextResponse }
> {
  try {
    const data: unknown = await request.json();
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: "Invalid JSON request body" },
        { status: 400 },
      ),
    };
  }
}

export function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

export function createRateLimitResponse(
  retryAfterSeconds: number,
): NextResponse {
  return NextResponse.json(
    {
      success: false,
      message: "Too many attempts. Please try again later.",
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSeconds),
        "Cache-Control": "no-store, max-age=0",
      },
    },
  );
}

export async function createAuthSessionResponse({
  user,
  message,
  status = 200,
}: {
  user: SessionUserRecord;
  message: string;
  status?: number;
}): Promise<NextResponse> {
  const userId = user._id.toString();
  const token = await signSessionToken({
    id: userId,
    email: user.email,
    name: user.name,
    role: user.role,
    tokenVersion: user.tokenVersion ?? 0,
  });

  const response = NextResponse.json(
    {
      success: true,
      message,
      data: {
        id: userId,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
      },
    },
    {
      status,
      headers: { "Cache-Control": "no-store, max-age=0" },
    },
  );

  response.cookies.set({
    ...getSessionCookieOptions(),
    value: token,
  });

  return response;
}
