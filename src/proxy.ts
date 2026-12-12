import { NextResponse, type NextRequest } from "next/server";
import {
  AUTH_COOKIE_NAME,
  getSessionCookieOptions,
  shouldRefreshSession,
  signSessionToken,
  verifySessionToken,
  type SessionPayload,
} from "@/lib/auth/session";

const PROTECTED_CLIENT_PREFIXES = [
  "/dashboard",
  "/projects",
  "/monitors",
  "/incidents",
  "/analytics",
  "/history",
  "/profile",
  "/settings",
];

function isProtectedClientPath(pathname: string): boolean {
  return PROTECTED_CLIENT_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

async function applySlidingSessionRefresh(
  response: NextResponse,
  session: SessionPayload,
): Promise<NextResponse> {
  if (!shouldRefreshSession(session)) {
    return response;
  }

  try {
    const refreshedToken = await signSessionToken({
      id: session.sub,
      email: session.email,
      name: session.name,
      role: session.role,
      tokenVersion: session.tokenVersion,
    });
    response.cookies.set({
      ...getSessionCookieOptions(),
      value: refreshedToken,
    });
  } catch {
    // Keep existing valid session cookie untouched if re-signing fails.
  }

  return response;
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isRootPath = pathname === "/";
  const isAdminPath = pathname === "/admin" || pathname.startsWith("/admin/");
  const isClientPath = isProtectedClientPath(pathname);

  if (!isRootPath && !isAdminPath && !isClientPath) {
    return NextResponse.next();
  }

  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  if (isRootPath) {
    if (!session) {
      return NextResponse.redirect(new URL("/login", request.url));
    }

    const redirectResponse = NextResponse.redirect(
      new URL(session.role === "admin" ? "/admin" : "/dashboard", request.url),
    );
    return applySlidingSessionRefresh(redirectResponse, session);
  }

  if (isAdminPath) {
    if (!session) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }

    if (session.role !== "admin") {
      return applySlidingSessionRefresh(
        NextResponse.redirect(new URL("/dashboard", request.url)),
        session,
      );
    }

    return applySlidingSessionRefresh(NextResponse.next(), session);
  }

  if (isClientPath) {
    if (!session) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }

    if (session.role === "admin") {
      return applySlidingSessionRefresh(
        NextResponse.redirect(new URL("/admin", request.url)),
        session,
      );
    }

    return applySlidingSessionRefresh(NextResponse.next(), session);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    {
      source:
        "/((?!api|_next/static|_next/image|favicon.ico|sitemap\\.xml|robots\\.txt|.*\\.(?:png|svg|ico|jpg|jpeg|webp|avif|gif|woff2?|ttf|eot|css|js|map|json|txt|xml)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
