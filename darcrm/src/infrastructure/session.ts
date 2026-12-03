import { apiMode } from "./api-mode";
import { cookies } from "next/headers";
import type { Session } from "@/domain/auth/session";

const COOKIE_NAME = "darcrm_session";
const SEVEN_DAYS = 60 * 60 * 24 * 7;
/** Treat the token as expired slightly early, so a page never starts loading with a token that dies mid-way. */
const EXPIRY_MARGIN_SECONDS = 60;

/**
 * Expiry (seconds since epoch) of the backend JWT, read from its payload. Not a signature check: the backend stays the
 * authority, this only stops the front from presenting a session the backend is bound to reject.
 */
function tokenExpiry(token: string): number | null {
  const payload = token.split(".")[1];
  if (!payload) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { exp?: unknown };
    return typeof claims.exp === "number" ? claims.exp : null;
  } catch {
    return null;
  }
}

const nowSeconds = () => Math.floor(Date.now() / 1000);

function isSession(value: unknown): value is Session {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.userId === "string" &&
    typeof candidate.displayName === "string" &&
    (candidate.role === "admin" || candidate.role === "agent" || candidate.role === "user")
  );
}

/**
 * Session lives in an httpOnly cookie.
 * Mock mode: the cookie holds the identity directly (demo only, not tamper-proof).
 * HTTP mode: it also holds the backend's access token, and the backend remains the authority.
 */
export async function readSession(): Promise<Session | null> {
  const raw = (await cookies()).get(COOKIE_NAME)?.value;
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(raw));
    if (!isSession(parsed)) return null;
    // A cookie left over from mock mode has no token: treat it as logged out so the user signs in again.
    if (apiMode() === "http" && !parsed.accessToken) return null;
    // An expired token means logged out: the site shows the visitor view instead of CRM links that would fail.
    const expiry = parsed.accessToken ? tokenExpiry(parsed.accessToken) : null;
    if (expiry !== null && expiry - EXPIRY_MARGIN_SECONDS <= nowSeconds()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function writeSession(session: Session): Promise<void> {
  // The cookie lives as long as the backend token (12 h by default), not longer.
  const expiry = session.accessToken ? tokenExpiry(session.accessToken) : null;
  const maxAge = expiry !== null ? Math.max(0, Math.min(SEVEN_DAYS, expiry - nowSeconds())) : SEVEN_DAYS;
  (await cookies()).set(COOKIE_NAME, encodeURIComponent(JSON.stringify(session)), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  });
}

export async function clearSession(): Promise<void> {
  (await cookies()).delete(COOKIE_NAME);
}
