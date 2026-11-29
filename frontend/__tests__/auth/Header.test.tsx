import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Header from "@/components/layout/Header";
import { AuthProvider } from "@/context/AuthContext";
import { readTokenFromDocument, writeSession } from "@/lib/auth";
import type { User } from "@/types";
import { clearCookies, fakeJwt, inOneHour } from "../helpers/jwt";

const replace = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ replace, refresh: jest.fn(), push: jest.fn() }) }));

const user: User = { id: "u1", name: "Muhammad Ihsan", email: "ihsan@example.com", created_at: "" };

beforeEach(() => {
  jest.clearAllMocks();
  clearCookies();
});

describe("Header (R3.2)", () => {
  it("shows who is signed in", () => {
    render(
      <AuthProvider initialToken="token" initialUser={user}>
        <Header />
      </AuthProvider>,
    );

    expect(screen.getByText("Muhammad Ihsan")).toBeInTheDocument();
  });

  it("Log out clears the session and goes to /login", async () => {
    const token = fakeJwt(inOneHour());
    writeSession(token, user, 3600);
    render(
      <AuthProvider initialToken={token} initialUser={user}>
        <Header />
      </AuthProvider>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Log out" }));

    expect(readTokenFromDocument()).toBeNull();
    expect(replace).toHaveBeenCalledWith("/login");
    expect(screen.queryByText("Muhammad Ihsan")).not.toBeInTheDocument();
  });
});
