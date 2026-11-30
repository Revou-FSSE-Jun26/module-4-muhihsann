import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import ProfileForm from "@/components/profile/ProfileForm";
import PasswordForm from "@/components/settings/PasswordForm";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { apiClient } from "@/lib/apiClient";
import { ApiError } from "@/lib/errors";
import { showSuccess } from "@/lib/toast";
import type { User } from "@/types";

jest.mock("next/navigation", () => ({ useRouter: () => ({ replace: jest.fn(), refresh: jest.fn(), push: jest.fn() }) }));
jest.mock("@/lib/apiClient", () => ({ apiClient: jest.fn() }));
jest.mock("@/lib/toast", () => ({ showError: jest.fn(), showSuccess: jest.fn() }));

const api = jest.mocked(apiClient);
const user: User = { id: "u1", name: "Muhamad Ihsan", email: "ihsan@revotask.dev", created_at: "2026-11-29T10:00:00Z" };

function Name() {
  return <p data-testid="context-name">{useAuth().user?.name}</p>;
}

function renderWithAuth(ui: ReactNode) {
  render(
    <AuthProvider initialToken="token" initialUser={user}>
      {ui}
      <Name />
    </AuthProvider>,
  );
}

beforeEach(() => jest.clearAllMocks());

describe("ProfileForm (R15)", () => {
  it("is pre-filled from AuthContext and saves only what changed (R15.2, R15.5)", async () => {
    api.mockResolvedValue({ ...user, name: "Muhamad Ihsan Putra" });
    renderWithAuth(<ProfileForm />);
    const name = screen.getByRole("textbox", { name: "Name" });

    expect(name).toHaveValue("Muhamad Ihsan");
    expect(screen.getByRole("textbox", { name: "Email" })).toHaveValue("ihsan@revotask.dev");
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();

    await userEvent.type(name, " Putra");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(api).toHaveBeenCalledWith("/api/users/me", { method: "PATCH", body: { name: "Muhamad Ihsan Putra" } });
    expect(screen.getByTestId("context-name")).toHaveTextContent("Muhamad Ihsan Putra");
    expect(showSuccess).toHaveBeenCalledWith("Profile updated");
  });

  it("shows a taken email under the email field (R15.4)", async () => {
    api.mockRejectedValue(new ApiError(409, "Email already registered"));
    renderWithAuth(<ProfileForm />);
    const email = screen.getByRole("textbox", { name: "Email" });

    await userEvent.clear(email);
    await userEvent.type(email, "bea.santos@revotask.dev");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(email).toHaveAccessibleDescription("Email already registered");
  });

  it("checks the email before sending", async () => {
    renderWithAuth(<ProfileForm />);
    const email = screen.getByRole("textbox", { name: "Email" });

    await userEvent.clear(email);
    await userEvent.type(email, "not-an-email");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(email).toHaveAccessibleDescription("Enter a valid email address.");
    expect(api).not.toHaveBeenCalled();
  });
});

describe("PasswordForm (R29)", () => {
  const fill = async (current: string, next: string, confirm: string) => {
    if (current) await userEvent.type(screen.getByLabelText("Current password"), current);
    if (next) await userEvent.type(screen.getByLabelText("New password"), next);
    if (confirm) await userEvent.type(screen.getByLabelText("Confirm new password"), confirm);
    await userEvent.click(screen.getByRole("button", { name: "Change password" }));
  };

  it("checks that new and confirm match before sending (R29.3)", async () => {
    renderWithAuth(<PasswordForm />);
    await fill("old-password", "new-password-1", "new-password-2");

    expect(screen.getByLabelText("Confirm new password")).toHaveAccessibleDescription("The passwords don't match.");
    expect(api).not.toHaveBeenCalled();
  });

  it("needs 8 characters and a different password", async () => {
    renderWithAuth(<PasswordForm />);
    await fill("old-password", "short", "short");
    expect(screen.getByLabelText("New password")).toHaveAccessibleDescription("Use at least 8 characters.");

    await userEvent.clear(screen.getByLabelText("New password"));
    await userEvent.clear(screen.getByLabelText("Confirm new password"));
    await fill("", "old-password", "old-password");
    expect(screen.getByLabelText("New password")).toHaveAccessibleDescription("Choose a password you haven't used here.");
    expect(api).not.toHaveBeenCalled();
  });

  it("changes the password and clears the form (R29.1)", async () => {
    api.mockResolvedValue({ changed: true });
    renderWithAuth(<PasswordForm />);
    await fill("old-password", "new-password-1", "new-password-1");

    expect(api).toHaveBeenCalledWith("/api/users/me/password", {
      method: "PATCH",
      body: { current_password: "old-password", new_password: "new-password-1" },
    });
    expect(showSuccess).toHaveBeenCalledWith("Password changed");
    expect(screen.getByLabelText("Current password")).toHaveValue("");
  });

  it("puts a wrong current password under its field (R29.2)", async () => {
    api.mockRejectedValue(
      new ApiError(400, "Current password is incorrect", { current_password: ["Current password is incorrect."] }),
    );
    renderWithAuth(<PasswordForm />);
    await fill("wrong-password", "new-password-1", "new-password-1");

    expect(screen.getByLabelText("Current password")).toHaveAccessibleDescription("Current password is incorrect.");
  });
});
