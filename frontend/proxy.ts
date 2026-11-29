/**
 * Route protection (FE-08, design 6.2, R3.1). Next.js 16 runs this before every matched request.
 * - A protected page without a valid session goes to /login.
 * - /login and /register with a valid session go to /.
 * "Valid" means the token cookie exists and its `exp` hasn't passed. This is only the first
 * check: the API verifies the signature on every request (BE-08), and a token it rejects is
 * cleared through /logout (CHANGELOG C-26).
 */
import { NextResponse, type NextRequest } from "next/server";
import { isTokenExpired, TOKEN_COOKIE, USER_COOKIE } from "@/lib/auth";

const AUTH_PAGES = new Set(["/login", "/register"]);

export function proxy(request: NextRequest) {
  const token = request.cookies.get(TOKEN_COOKIE)?.value;
  const signedIn = token !== undefined && !isTokenExpired(token);
  const isAuthPage = AUTH_PAGES.has(request.nextUrl.pathname);

  if (isAuthPage) {
    return signedIn ? NextResponse.redirect(new URL("/", request.url)) : NextResponse.next();
  }
  if (signedIn) return NextResponse.next();

  const response = NextResponse.redirect(new URL("/login", request.url));
  if (token) {
    // An expired session: drop the stale cookies on the way out.
    response.cookies.delete(TOKEN_COOKIE);
    response.cookies.delete(USER_COOKIE);
  }
  return response;
}

export const config = {
  // The ten protected pages in R3.1, plus the two auth pages.
  matcher: [
    "/",
    "/boards/:path*",
    "/my-tasks",
    "/profile",
    "/activity",
    "/calendar",
    "/notes",
    "/companies",
    "/help",
    "/settings",
    "/login",
    "/register",
  ],
};
