import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { AuthProvider } from "@/context/AuthContext";
import { MESSAGES, messageFor, useErrorHandler } from "@/hooks/useErrorHandler";
import { ApiError } from "@/lib/errors";
import { showError } from "@/lib/toast";
import type { User } from "@/types";

const replace = jest.fn();
const refresh = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ replace, refresh, push: jest.fn() }) }));
jest.mock("@/lib/toast", () => ({ showError: jest.fn() }));

const user: User = { id: "u1", name: "Ihsan", email: "ihsan@example.com", created_at: "2026-11-01T00:00:00Z" };

function wrapper(signedIn: boolean) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <AuthProvider initialToken={signedIn ? "token" : null} initialUser={signedIn ? user : null}>
        {children}
      </AuthProvider>
    );
  };
}

beforeEach(() => jest.clearAllMocks());

describe("messageFor (design 6.4)", () => {
  it.each([
    [new ApiError(0, "Network error"), MESSAGES.network],
    [new ApiError(403, "Forbidden"), MESSAGES.forbidden],
    [new ApiError(404, "Card not found"), MESSAGES.notFound],
    [new ApiError(500, "Traceback ..."), MESSAGES.server],
    [new ApiError(409, "Email already registered"), "Email already registered"],
    [new Error("boom"), MESSAGES.server],
  ])("maps %p to %p", (error, expected) => {
    expect(messageFor(error, true)).toBe(expected);
  });

  it("shows the server's 401 message when signed out (wrong password)", () => {
    expect(messageFor(new ApiError(401, "Invalid email or password"), false)).toBe("Invalid email or password");
  });
});

describe("useErrorHandler", () => {
  it("shows one toast and returns the message", () => {
    const { result } = renderHook(() => useErrorHandler(), { wrapper: wrapper(true) });

    let message = "";
    act(() => {
      message = result.current.handleError(new ApiError(409, "Email already registered"));
    });

    expect(message).toBe("Email already registered");
    expect(showError).toHaveBeenCalledTimes(1);
    expect(showError).toHaveBeenCalledWith("Email already registered");
    expect(replace).not.toHaveBeenCalled();
  });

  it("logs out and goes to /login on a 401 while signed in (R3.3)", () => {
    const { result } = renderHook(() => useErrorHandler(), { wrapper: wrapper(true) });

    act(() => {
      result.current.handleError(new ApiError(401, "Token expired"));
    });

    expect(showError).toHaveBeenCalledWith(MESSAGES.sessionExpired);
    expect(replace).toHaveBeenCalledWith("/login");
  });

  it("skips the toast with { toast: false } but still logs out on a 401", () => {
    const { result } = renderHook(() => useErrorHandler(), { wrapper: wrapper(true) });

    let message = "";
    act(() => {
      message = result.current.handleError(new ApiError(401, "Token expired"), { toast: false });
    });

    expect(message).toBe(MESSAGES.sessionExpired);
    expect(showError).not.toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith("/login");
  });

  it("stays on the page on a 401 while signed out", () => {
    const { result } = renderHook(() => useErrorHandler(), { wrapper: wrapper(false) });

    act(() => {
      result.current.handleError(new ApiError(401, "Invalid email or password"));
    });

    expect(showError).toHaveBeenCalledWith("Invalid email or password");
    expect(replace).not.toHaveBeenCalled();
  });
});
