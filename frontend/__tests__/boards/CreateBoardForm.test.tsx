import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CreateBoardForm from "@/components/boards/CreateBoardForm";
import { AuthProvider } from "@/context/AuthContext";
import { apiClient } from "@/lib/apiClient";
import { ApiError } from "@/lib/errors";
import { showSuccess } from "@/lib/toast";

const refresh = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ refresh, replace: jest.fn(), push: jest.fn() }) }));
jest.mock("@/lib/apiClient", () => ({ apiClient: jest.fn() }));
jest.mock("@/lib/toast", () => ({ showSuccess: jest.fn(), showError: jest.fn() }));

const api = jest.mocked(apiClient);

function renderForm() {
  const onClose = jest.fn();
  render(
    <AuthProvider initialToken="token" initialUser={null}>
      <CreateBoardForm open onClose={onClose} />
    </AuthProvider>,
  );
  return {
    onClose,
    name: screen.getByRole("textbox", { name: "Board name" }),
    submit: screen.getByRole("button", { name: "Create board" }),
  };
}

beforeEach(() => jest.clearAllMocks());

describe("CreateBoardForm (R4.1, R4.7, FE-06)", () => {
  it("is a modal dialog with the name field focused", () => {
    const { name } = renderForm();

    expect(screen.getByRole("dialog", { name: "New board" })).toBeInTheDocument();
    expect(name).toHaveFocus();
  });

  it("needs a name before calling the API", async () => {
    const { name, submit } = renderForm();

    await userEvent.type(name, "   ");
    await userEvent.click(submit);

    expect(name).toHaveAccessibleDescription("Enter a board name.");
    expect(api).not.toHaveBeenCalled();
  });

  it("creates the board, shows a toast, closes, and refreshes the server data", async () => {
    api.mockResolvedValue({ id: "b9", name: "Launch Plan" });
    const { name, submit, onClose } = renderForm();

    await userEvent.type(name, " Launch Plan ");
    await userEvent.click(submit);

    expect(api).toHaveBeenCalledWith("/api/boards", { method: "POST", body: { name: "Launch Plan" } });
    expect(showSuccess).toHaveBeenCalledWith('Board "Launch Plan" created');
    expect(onClose).toHaveBeenCalled();
    expect(refresh).toHaveBeenCalled();
  });

  it("shows the server's field error under the name", async () => {
    api.mockRejectedValue(new ApiError(400, "Validation failed", { name: ["Longer than maximum length 100."] }));
    const { name, submit, onClose } = renderForm();

    await userEvent.type(name, "x");
    await userEvent.click(submit);

    expect(name).toHaveAccessibleDescription("Longer than maximum length 100.");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("Cancel closes without saving", async () => {
    const { onClose } = renderForm();

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onClose).toHaveBeenCalled();
    expect(api).not.toHaveBeenCalled();
  });
});
