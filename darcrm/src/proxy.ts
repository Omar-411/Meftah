import { NextResponse, type NextRequest } from "next/server";
import { LOGIN_ROUTE, staffLoginPath } from "@/infrastructure/staff-login";

/** Path that matches no page, so Next renders its regular 404. */
const NOT_FOUND = "/__introuvable";

/**
 * Serves the staff login page at the private STAFF_LOGIN_PATH and hides it at /connexion.
 * A rewrite does not run the proxy again, so the private address can still render /connexion.
 */
export function proxy(request: NextRequest) {
  const secret = staffLoginPath();
  if (secret === LOGIN_ROUTE) return NextResponse.next();

  const { pathname } = request.nextUrl;
  if (pathname === secret) return NextResponse.rewrite(new URL(`${LOGIN_ROUTE}${request.nextUrl.search}`, request.url));
  if (pathname === LOGIN_ROUTE) return NextResponse.rewrite(new URL(NOT_FOUND, request.url));
  return NextResponse.next();
}

export const config = {
  // Only page navigations to a single top-level segment can be the login page; skip assets and Next internals.
  matcher: ["/((?!_next/|api/|.*\\.[a-z0-9]+$)[^/]+)"],
};
