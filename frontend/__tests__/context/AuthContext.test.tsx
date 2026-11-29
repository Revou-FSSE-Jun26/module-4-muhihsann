import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { USER_COOKIE, parseUserCookie, readTokenFromDocument } from "@/lib/auth";
import type { User } from "@/types";
import { clearCookies, fakeJwt, inOneHour } from "../helpers/jwt";

const replace = jest.fn();
const refresh = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ replace, refresh, push: jest.fn() }) }));

const user: User = { id: "u1", name: "Ihsan", email: "ihsan@example.com", created_at: "2026-11-01T00:00:00Z" };

function readUserCookie(): User | null {
  const item = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${USER_COOKIE}=`));
  return parseUserCookie(item?.slice(USER_COOKIE.length + 1));
}

function Probe() {
  const { user: current, isAuthenticated, login, logout, updateUser } = useAuth();
  return (
    <div>
      <p>{isAuthenticated ? `Signed in as ${current?.name}` : "Signed out"}</p>
      <button onClick={() => login({ token: fakeJwt(inOneHour()), expires_in: 3600, user })}>Log in</button>
      <button onClick={() => updateUser({ ...user, name: "Muhammad Ihsan" })}>Rename</button>
      <button onClick={logout}>Log out</button>
    </div>
  );
}

function renderSignedOut() {
  render(
    <AuthProvider initialToken={null} initialUser={null}>
      <Probe />
    </AuthProvider>,
  );
}

beforeEach(() => {
  clearCookies();
  jest.clearAllMocks();
});

describe("AuthContext", () => {
  it("starts from the session the server read", () => {
    render(
      <AuthProvider initialToken="token" initialUser={user}>
        <Probe />
      </AuthProvider>,
    );

    expect(screen.getByText("Signed in as Ihsan")).toBeInTheDocument();
  });

  it("login stores the token and user in cookies", async () => {
    renderSignedOut();
    expect(screen.getByText("Signed out")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(screen.getByText("Signed in as Ihsan")).toBeInTheDocument();
    expect(readTokenFromDocument()).not.toBeNull();
    expect(readUserCookie()).toEqual(user);
  });

  it("updateUser replaces the stored user", async () => {
    renderSignedOut();
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));

    await userEvent.click(screen.getByRole("button", { name: "Rename" }));

    expect(screen.getByText("Signed in as Muhammad Ihsan")).toBeInTheDocument();
    expect(readUserCookie()?.name).toBe("Muhammad Ihsan");
  });

  it("logout clears the cookies and goes to /login", async () => {
    renderSignedOut();
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));

    await userEvent.click(screen.getByRole("button", { name: "Log out" }));

    expect(screen.getByText("Signed out")).toBeInTheDocument();
    expect(readTokenFromDocument()).toBeNull();
    expect(readUserCookie()).toBeNull();
    expect(replace).toHaveBeenCalledWith("/login");
  });

  it("useAuth outside the provider fails loudly", () => {
    const spy = jest.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow("useAuth must be used inside <AuthProvider>");
    spy.mockRestore();
  });
});
