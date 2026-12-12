import type { UserRole } from "@/models/User";
import { getAuthSecret } from "@/lib/auth/auth-env";

export const AUTH_COOKIE_NAME = "argus_auth_token";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
export const SESSION_REFRESH_THRESHOLD_SECONDS = Math.floor(
  SESSION_TTL_SECONDS / 2,
); // Refresh sliding session once past half of its 7-day lifetime

const MAX_TOKEN_LENGTH = 4096;
const BASE64URL_REGEX = /^[A-Za-z0-9_-]+$/;
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export interface SessionUserInput {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  tokenVersion: number;
}

export interface SessionPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
  tokenVersion: number;
  iat: number;
  exp: number;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function decodeBase64Url(value: string): Uint8Array | null {
  if (!value || !BASE64URL_REGEX.test(value)) {
    return null;
  }

  try {
    const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
    const paddingLength = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + "=".repeat(paddingLength);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

let cachedHmacSecret: string | null = null;
let cachedHmacKeyPromise: Promise<CryptoKey> | null = null;

function importHmacKey(secret: string): Promise<CryptoKey> {
  if (cachedHmacKeyPromise && cachedHmacSecret === secret) {
    return cachedHmacKeyPromise;
  }

  const keyPromise = globalThis.crypto.subtle
    .importKey(
      "raw",
      toArrayBuffer(textEncoder.encode(secret)),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign", "verify"],
    )
    .catch((error) => {
      if (cachedHmacKeyPromise === keyPromise) {
        cachedHmacSecret = null;
        cachedHmacKeyPromise = null;
      }
      throw error;
    });

  cachedHmacSecret = secret;
  cachedHmacKeyPromise = keyPromise;
  return keyPromise;
}

function isValidRole(value: unknown): value is UserRole {
  return value === "admin" || value === "client";
}

function parseSessionPayload(raw: unknown): SessionPayload | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }

  const candidate = raw as Record<string, unknown>;
  const { sub, email, name, role, tokenVersion, iat, exp } = candidate;

  if (
    typeof sub !== "string" ||
    !sub ||
    typeof email !== "string" ||
    !email ||
    typeof name !== "string" ||
    !name ||
    !isValidRole(role) ||
    typeof tokenVersion !== "number" ||
    !Number.isInteger(tokenVersion) ||
    tokenVersion < 0 ||
    typeof iat !== "number" ||
    !Number.isFinite(iat) ||
    typeof exp !== "number" ||
    !Number.isFinite(exp)
  ) {
    return null;
  }

  return { sub, email, name, role, tokenVersion, iat, exp };
}

export async function signSessionToken(
  user: SessionUserInput,
  ttlSeconds = SESSION_TTL_SECONDS,
): Promise<string> {
  const secret = getAuthSecret();
  const key = await importHmacKey(secret);

  const nowSeconds = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    tokenVersion: user.tokenVersion,
    iat: nowSeconds,
    exp: nowSeconds + ttlSeconds,
  };

  const headerPart = encodeBase64Url(
    textEncoder.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })),
  );
  const payloadPart = encodeBase64Url(
    textEncoder.encode(JSON.stringify(payload)),
  );
  const signingInput = `${headerPart}.${payloadPart}`;

  const signature = await globalThis.crypto.subtle.sign(
    "HMAC",
    key,
    toArrayBuffer(textEncoder.encode(signingInput)),
  );

  const signaturePart = encodeBase64Url(new Uint8Array(signature));
  return `${signingInput}.${signaturePart}`;
}

export async function verifySessionToken(
  token: string | null | undefined,
): Promise<SessionPayload | null> {
  if (!token || token.length > MAX_TOKEN_LENGTH) {
    return null;
  }

  const parts = token.split(".");
  if (parts.length !== 3) {
    return null;
  }

  const [headerPart, payloadPart, signaturePart] = parts;
  if (!headerPart || !payloadPart || !signaturePart) {
    return null;
  }

  const headerBytes = decodeBase64Url(headerPart);
  const payloadBytes = decodeBase64Url(payloadPart);
  const signatureBytes = decodeBase64Url(signaturePart);

  if (!headerBytes || !payloadBytes || !signatureBytes) {
    return null;
  }

  let headerJson: unknown;
  try {
    headerJson = JSON.parse(textDecoder.decode(headerBytes));
  } catch {
    return null;
  }

  if (
    !headerJson ||
    typeof headerJson !== "object" ||
    (headerJson as Record<string, unknown>).alg !== "HS256" ||
    (headerJson as Record<string, unknown>).typ !== "JWT"
  ) {
    return null;
  }

  let secret: string;
  try {
    secret = getAuthSecret();
  } catch (error) {
    console.error("Session verification config error:", error);
    return null;
  }

  const key = await importHmacKey(secret);
  const signingInput = `${headerPart}.${payloadPart}`;
  const isSignatureValid = await globalThis.crypto.subtle.verify(
    "HMAC",
    key,
    toArrayBuffer(signatureBytes),
    toArrayBuffer(textEncoder.encode(signingInput)),
  );

  if (!isSignatureValid) {
    return null;
  }

  let payloadJson: unknown;
  try {
    payloadJson = JSON.parse(textDecoder.decode(payloadBytes));
  } catch {
    return null;
  }

  const payload = parseSessionPayload(payloadJson);
  if (!payload) {
    return null;
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (payload.exp <= nowSeconds) {
    return null;
  }

  return payload;
}

export function shouldRefreshSession(
  payload: SessionPayload,
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  const ageSeconds = nowSeconds - payload.iat;
  return ageSeconds >= SESSION_REFRESH_THRESHOLD_SECONDS;
}

export function getSessionCookieOptions(maxAge = SESSION_TTL_SECONDS) {
  return {
    name: AUTH_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge,
  };
}
