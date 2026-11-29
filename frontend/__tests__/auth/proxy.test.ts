/**
 * @jest-environment node
 */
// NextRequest needs the Fetch API classes, which jsdom doesn't provide.
import { NextRequest } from "next/server";
import { config, proxy } from "@/proxy";
import { TOKEN_COOKIE, USER_COOKIE } from "@/lib/auth";
import { anHourAgo, fakeJwt, inOneHour } from "../helpers/jwt";

const ORIGIN = "http://localhost:3000";
const PROTECTED = ["/", "/boards/b1", "/my-tasks", "/profile", "/activity", "/calendar", "/notes", "/companies", "/help", "/settings"];

function request(path: string, token?: string) {
  const req = new NextRequest(new URL(path, ORIGIN));
  if (token) req.cookies.set(TOKEN_COOKIE, token);
  return req;
}

function location(response: Response): string | null {
  const value = response.headers.get("location");
  return value ? new URL(value).pathname : null;
}

describe("proxy (R3.1, design 6.2)", () => {
  it.each(PROTECTED)("sends a signed-out visitor from %s to /login", (path) => {
    expect(location(proxy(request(path)))).toBe("/login");
  });

  it.each(PROTECTED)("lets a signed-in user open %s", (path) => {
    expect(location(proxy(request(path, fakeJwt(inOneHour()))))).toBeNull();
  });

  it.each(["/login", "/register"])("sends a signed-in user from %s to /", (path) => {
    expect(location(proxy(request(path, fakeJwt(inOneHour()))))).toBe("/");
  });

  it.each(["/login", "/register"])("lets a signed-out visitor open %s", (path) => {
    expect(location(proxy(request(path)))).toBeNull();
  });

  it("treats an expired token as signed out and deletes the stale cookies", () => {
    const response = proxy(request("/my-tasks", fakeJwt(anHourAgo())));

    expect(location(response)).toBe("/login");
    const cleared = response.headers.getSetCookie().join("\n");
    expect(cleared).toContain(`${TOKEN_COOKIE}=;`);
    expect(cleared).toContain(`${USER_COOKIE}=;`);
  });

  it("lets /login open with an expired token, so there is no redirect loop (C-26)", () => {
    expect(location(proxy(request("/login", fakeJwt(anHourAgo()))))).toBeNull();
  });

  it("matches every protected page in R3.1", () => {
    const matcher = config.matcher;
    for (const page of ["/", "/boards/:path*", "/my-tasks", "/profile", "/activity", "/calendar", "/notes", "/companies", "/help", "/settings"]) {
      expect(matcher).toContain(page);
    }
  });
});
