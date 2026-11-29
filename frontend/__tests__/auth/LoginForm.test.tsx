import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LoginForm from "@/components/auth/LoginForm";
import { AuthProvider } from "@/context/AuthContext";
import { apiClient } from "@/lib/apiClient";
import { readTokenFromDocument } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { showError, showSuccess } from "@/lib/toast";
import type { LoginResult } from "@/types";
import { clearCookies, fakeJwt, inOneHour } from "../helpers/jwt";

const replace = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ replace, refresh: jest.fn(), push: jest.fn() }) }));
jest.mock("@/lib/apiClient", () => ({ apiClient: jest.fn() }));
jest.mock("@/lib/toast", () => ({ showSuccess: jest.fn(), showError: jest.fn() }));

const api = jest.mocked(apiClient);

function renderForm() {
  render(
    <AuthProvider initialToken={null} initialUser={null}>
      <LoginForm />
    </AuthProvider>,
  );
  return {
    email: screen.getByLabelText("Email"),
    password: screen.getByLabelText("Password"),
    submit: screen.getByRole("button", { name: "Log in" }),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  clearCookies();
});

describe("LoginForm (R2.3, R2.4)", () => {
  it("asks for both fields before calling the API", async () => {
    const { email, password, submit } = renderForm();

    await userEvent.click(submit);

    expect(email).toHaveAccessibleDescription("Enter your email.");
    expect(password).toHaveAccessibleDescription("Enter your password.");
    expect(api).not.toHaveBeenCalled();
  });

  it("stores the session and goes to / on success", async () => {
    const result: LoginResult = {
      token: fakeJwt(inOneHour()),
      expires_in: 3600,
      user: { id: "u1", name: "Ihsan", email: "ihsan@example.com", created_at: "" },
    };
    api.mockResolvedValue(result);
    const { email, password, submit } = renderForm();

    await userEvent.type(email, "ihsan@example.com");
    await userEvent.type(password, "correct horse");
    await userEvent.click(submit);

    expect(api).toHaveBeenCalledWith("/api/auth/login", {
      method: "POST",
      body: { email: "ihsan@example.com", password: "correct horse" },
      token: null,
    });
    expect(readTokenFromDocument()).toBe(result.token);
    expect(showSuccess).toHaveBeenCalledWith("Welcome back, Ihsan");
    expect(replace).toHaveBeenCalledWith("/");
  });

  it("shows the server's message on the page and stays on /login", async () => {
    api.mockRejectedValue(new ApiError(401, "Invalid email or password"));
    const { email, password, submit } = renderForm();

    await userEvent.type(email, "ihsan@example.com");
    await userEvent.type(password, "wrong password");
    await userEvent.click(submit);

    expect(screen.getByRole("alert")).toHaveTextContent("Invalid email or password");
    expect(showError).not.toHaveBeenCalled(); // one message, on the page
    expect(replace).not.toHaveBeenCalled();
    expect(readTokenFromDocument()).toBeNull();
    expect(submit).toBeEnabled();
  });
});
