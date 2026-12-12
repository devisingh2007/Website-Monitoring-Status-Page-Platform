import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import {
  AUTH_COOKIE_NAME,
  getSessionCookieOptions,
  verifySessionToken,
} from "@/lib/auth/session";
import { enforceSameOrigin } from "@/lib/security/same-origin";
import User from "@/models/User";

/**
 * Signs out the current browser session by invalidating all active tokens for
 * that user via tokenVersion increment (when a valid session token is present)
 * and always clearing the auth cookie even if the token is already invalid/expired.
 */
export async function POST(request: Request) {
  const csrfError = enforceSameOrigin(request, {
    requireJsonContentType: false,
  });
  if (csrfError) {
    return csrfError;
  }

  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
    const payload = await verifySessionToken(token);

    if (payload?.sub) {
      await connectDB();
      await User.updateOne(
        { _id: payload.sub },
        { $inc: { tokenVersion: 1 } },
      );
    }
  } catch (error) {
    // Logout must stay idempotent and always clear the client cookie even if
    // token revocation fails transiently or the token was already invalid.
    console.error("POST /api/auth/logout revocation warning:", error);
  }

  const response = NextResponse.json(
    {
      success: true,
      message: "Logged out successfully",
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store, max-age=0" },
    },
  );

  response.cookies.set({
    ...getSessionCookieOptions(0),
    value: "",
  });

  return response;
}
