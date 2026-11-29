import { NextResponse, type NextRequest } from "next/server";

import { TOKEN_COOKIE, USER_COOKIE } from "@/lib/auth";

/**
 * Deletes the session cookies, then sends the user to /login (design 6.2, CHANGELOG C-26).
 * Server Components redirect here when the API rejects a token. The Logout button does not
 * use this route; it calls logout() from AuthContext, which clears the same cookies in the
 * browser. Never link to /logout with <Link>: Next.js prefetches links, which would sign the
 * user out just by showing one.
 */
export function GET(request: NextRequest) {
  const response = NextResponse.redirect(new URL("/login", request.url));
  response.cookies.delete(TOKEN_COOKIE);
  response.cookies.delete(USER_COOKIE);
  return response;
}
