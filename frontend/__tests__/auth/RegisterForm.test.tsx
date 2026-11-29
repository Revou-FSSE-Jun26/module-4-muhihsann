import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RegisterForm from "@/components/auth/RegisterForm";
import { AuthProvider } from "@/context/AuthContext";
import { apiClient } from "@/lib/apiClient";
import { ApiError } from "@/lib/errors";
import { showError, showSuccess } from "@/lib/toast";

const replace = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ replace, refresh: jest.fn(), push: jest.fn() }) }));
jest.mock("@/lib/apiClient", () => ({ apiClient: jest.fn() }));
jest.mock("@/lib/toast", () => ({ showSuccess: jest.fn(), showError: jest.fn() }));

const api = jest.mocked(apiClient);

function renderForm() {
  render(
    <AuthProvider initialToken={null} initialUser={null}>
      <RegisterForm />
    </AuthProvider>,
  );
  return {
    name: screen.getByLabelText("Name"),
    email: screen.getByLabelText("Email"),
    password: screen.getByLabelText("Password"),
    submit: screen.getByRole("button", { name: "Create account" }),
  };
}

beforeEach(() => jest.clearAllMocks());

describe("RegisterForm (R1.4, R1.5)", () => {
  it("shows a message under each empty field and sends nothing", async () => {
    const { name, email, password, submit } = renderForm();

    await userEvent.click(submit);

    expect(name).toHaveAccessibleDescription("Enter your name.");
    expect(email).toHaveAccessibleDescription("Enter your email.");
    expect(password).toHaveAccessibleDescription("Use at least 8 characters.");
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveFocus(); // first invalid field
    expect(api).not.toHaveBeenCalled();
  });

  it("rejects a bad email and a short password before calling the API", async () => {
    const { name, email, password, submit } = renderForm();

    await userEvent.type(name, "Ihsan");
    await userEvent.type(email, "ihsan@example");
    await userEvent.type(password, "short");
    await userEvent.click(submit);

    expect(email).toHaveAccessibleDescription("Enter a valid email address.");
    expect(password).toHaveAccessibleDescription("Use at least 8 characters.");
    expect(email).toHaveFocus();
    expect(api).not.toHaveBeenCalled();
  });

  it("clears a message as soon as the field becomes valid", async () => {
    const { name, submit } = renderForm();
    await userEvent.click(submit);

    await userEvent.type(name, "Ihsan");

    expect(name).not.toHaveAttribute("aria-invalid");
    expect(screen.queryByText("Enter your name.")).not.toBeInTheDocument();
  });

  it("registers with trimmed values, shows a toast, and goes to /login", async () => {
    api.mockResolvedValue({ id: "u1", name: "Ihsan", email: "ihsan@example.com", created_at: "" });
    const { name, email, password, submit } = renderForm();

    await userEvent.type(name, "  Ihsan ");
    await userEvent.type(email, " ihsan@example.com ");
    await userEvent.type(password, "correct horse");
    await userEvent.click(submit);

    expect(api).toHaveBeenCalledWith("/api/auth/register", {
      method: "POST",
      body: { name: "Ihsan", email: "ihsan@example.com", password: "correct horse" },
      token: null,
    });
    expect(showSuccess).toHaveBeenCalledWith("Account created. Log in to continue.");
    expect(replace).toHaveBeenCalledWith("/login");
  });

  it("puts a 409 from the server under the email field", async () => {
    api.mockRejectedValue(new ApiError(409, "Email already registered"));
    const { name, email, password, submit } = renderForm();

    await userEvent.type(name, "Ihsan");
    await userEvent.type(email, "taken@example.com");
    await userEvent.type(password, "correct horse");
    await userEvent.click(submit);

    expect(email).toHaveAccessibleDescription("Email already registered");
    expect(showError).not.toHaveBeenCalled(); // shown on the page, not repeated in a toast
    expect(replace).not.toHaveBeenCalled();
    expect(submit).toBeEnabled();
  });

  it("shows a network failure on the page", async () => {
    api.mockRejectedValue(new ApiError(0, "Network error"));
    const { name, email, password, submit } = renderForm();

    await userEvent.type(name, "Ihsan");
    await userEvent.type(email, "ihsan@example.com");
    await userEvent.type(password, "correct horse");
    await userEvent.click(submit);

    expect(screen.getByRole("alert")).toHaveTextContent("Can't reach the server.");
  });
});
