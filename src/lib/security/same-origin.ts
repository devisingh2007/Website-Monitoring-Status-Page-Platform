import "server-only";
import { NextResponse } from "next/server";

interface SameOriginOptions {
  /** Require Content-Type: application/json (default true for JSON mutation routes). */
  requireJsonContentType?: boolean;
}

function getAllowedOrigins(request: Request): Set<string> {
  const allowed = new Set<string>();

  const configuredAppUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configuredAppUrl) {
    try {
      allowed.add(new URL(configuredAppUrl).origin);
    } catch {
      // Ignore malformed env fallback; host headers still provide current origin.
    }
  }

  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const host = forwardedHost || request.headers.get("host")?.trim();
  if (host) {
    const forwardedProto = request.headers
      .get("x-forwarded-proto")
      ?.split(",")[0]
      ?.trim();
    const requestProto = (() => {
      try {
        return new URL(request.url).protocol.replace(":", "");
      } catch {
        return "https";
      }
    })();
    const protocol = forwardedProto || requestProto || "https";
    allowed.add(`${protocol}://${host}`);
  }

  try {
    allowed.add(new URL(request.url).origin);
  } catch {
    // Ignore malformed request.url fallback.
  }

  return allowed;
}

function parseOriginHeader(rawValue: string | null): string | null {
  if (!rawValue) return null;
  const trimmed = rawValue.trim();
  if (!trimmed || trimmed === "null") return null;
  try {
    return new URL(trimmed).origin;
  } catch {
    return null;
  }
}

/**
 * Enforces same-origin requests and optional JSON Content-Type on cookie-authenticated
 * mutation handlers (POST/PUT/PATCH/DELETE) to mitigate CSRF.
 */
export function enforceSameOrigin(
  request: Request,
  options: SameOriginOptions = {},
): NextResponse | null {
  const { requireJsonContentType = true } = options;

  if (requireJsonContentType) {
    const contentType =
      request.headers.get("content-type")?.toLowerCase() ?? "";
    if (!contentType.includes("application/json")) {
      return NextResponse.json(
        {
          success: false,
          message: "Forbidden: Content-Type must be application/json",
        },
        { status: 403 },
      );
    }
  }

  const allowedOrigins = getAllowedOrigins(request);
  const originHeader = request.headers.get("origin");
  if (originHeader !== null) {
    const parsedOrigin = parseOriginHeader(originHeader);
    if (!parsedOrigin || !allowedOrigins.has(parsedOrigin)) {
      return NextResponse.json(
        {
          success: false,
          message: "Forbidden: Cross-origin request rejected",
        },
        { status: 403 },
      );
    }
    return null;
  }

  const secFetchSite = request.headers
    .get("sec-fetch-site")
    ?.trim()
    .toLowerCase();
  if (secFetchSite) {
    if (secFetchSite === "same-origin" || secFetchSite === "none") {
      return null;
    }
    return NextResponse.json(
      {
        success: false,
        message: "Forbidden: Cross-site request rejected",
      },
      { status: 403 },
    );
  }

  const refererOrigin = parseOriginHeader(request.headers.get("referer"));
  if (refererOrigin && allowedOrigins.has(refererOrigin)) {
    return null;
  }

  // Reject browser mutations lacking Origin/Sec-Fetch-Site/matching Referer.
  return NextResponse.json(
    {
      success: false,
      message: "Forbidden: Unable to verify request origin",
    },
    { status: 403 },
  );
}
