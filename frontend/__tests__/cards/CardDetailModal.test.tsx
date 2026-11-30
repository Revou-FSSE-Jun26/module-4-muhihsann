import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CardDetailModal from "@/components/cards/CardDetailModal";
import { apiClient } from "@/lib/apiClient";
import type { Card } from "@/types";
import { card, column, members } from "../helpers/board";

jest.mock("next/navigation", () => ({ useRouter: () => ({ replace: jest.fn(), refresh: jest.fn(), push: jest.fn() }) }));
jest.mock("@/lib/apiClient", () => ({ apiClient: jest.fn() }));
jest.mock("@/lib/toast", () => ({ showError: jest.fn(), showSuccess: jest.fn() }));
// One stable object, like the real AuthContext: a new logout() each render would re-run the loaders.
const mockAuth = { isAuthenticated: true, logout: () => {}, user: { id: "u1", name: "Muhamad Ihsan" } };
jest.mock("@/context/AuthContext", () => ({ useAuth: () => mockAuth }));

const api = jest.mocked(apiClient);
const columns = [column("todo", "Not Started", 1024), column("done", "Completed", 2048)];
const theCard = card("1", "todo", 1024, { title: "Fix the checkout bug", priority: "urgent", comment_count: 0 });

// Every GET the modal makes on open: comments and time.
function routeGets(url: string) {
  if (url.endsWith("/comments")) return Promise.resolve([]);
  if (url.endsWith("/time")) return Promise.resolve({ items: [], total_minutes: 0, my_week_minutes: 0 });
  return Promise.reject(new Error(`unexpected ${url}`));
}

function renderModal(role: "admin" | "member", overrides: Partial<Parameters<typeof CardDetailModal>[0]> = {}) {
  const props = {
    card: theCard,
    columns,
    members,
    role,
    today: "2026-11-29",
    onClose: jest.fn(),
    onMove: jest.fn().mockResolvedValue(true),
    onUpdated: jest.fn(),
    onDeleted: jest.fn(),
    onCommentCountChange: jest.fn(),
    onTimeLogged: jest.fn(),
    ...overrides,
  };
  render(<CardDetailModal {...props} />);
  return props;
}

beforeEach(() => {
  jest.clearAllMocks();
  api.mockImplementation((url: string, opts?: { method?: string }) => (opts?.method ? Promise.resolve(undefined) : routeGets(url)));
});

describe("CardDetailModal (R9.8, R19.7)", () => {
  it("opens as a dialog named by the card title", async () => {
    renderModal("admin");
    expect(screen.getByRole("dialog", { name: "Fix the checkout bug" })).toBeInTheDocument();
    expect(await screen.findByText("No comments yet.")).toBeInTheDocument();
  });

  it("lets an Admin edit and save only the changed fields (R7.2)", async () => {
    const saved: Card = { ...theCard, title: "Fix checkout rounding", priority: "high" };
    api.mockImplementation((url: string, opts?: { method?: string }) =>
      opts?.method === "PATCH" ? Promise.resolve(saved) : routeGets(url),
    );
    const props = renderModal("admin");
    const title = screen.getByRole("textbox", { name: "Title" });

    await userEvent.clear(title);
    await userEvent.type(title, "Fix checkout rounding");
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Priority" }), "high");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(api).toHaveBeenCalledWith("/api/cards/1", {
      method: "PATCH",
      body: { title: "Fix checkout rounding", priority: "high" },
    });
    expect(props.onUpdated).toHaveBeenCalledWith(saved);
  });

  it("shows a User the fields read-only, but Status, comments, and time stay usable", async () => {
    renderModal("member");

    expect(screen.queryByRole("textbox", { name: "Title" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save changes" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Delete/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mark complete" })).not.toBeInTheDocument();
    expect(screen.getByText("Only an Admin can change these fields.")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Status" })).toBeEnabled();
    expect(screen.getByTestId("comment-input")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Log time" })).toBeInTheDocument();
  });

  it("Status moves the card: the keyboard path for drag-and-drop (FE-13)", async () => {
    const props = renderModal("member");

    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Status" }), "done");

    expect(props.onMove).toHaveBeenCalledWith("done");
  });

  it("marks a card complete (R7.3)", async () => {
    renderModal("admin");

    await userEvent.click(screen.getByRole("button", { name: "Mark complete" }));

    expect(api).toHaveBeenCalledWith("/api/cards/1", { method: "PATCH", body: { is_completed: true } });
  });

  it("asks before deleting, and Escape closes only the question (R7.5)", async () => {
    const props = renderModal("admin");

    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    const confirm = screen.getByRole("dialog", { name: "Delete WEB-1?" });
    await userEvent.keyboard("{Escape}");
    expect(confirm).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Fix the checkout bug" })).toBeInTheDocument();
    expect(props.onClose).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await userEvent.click(within(screen.getByRole("dialog", { name: "Delete WEB-1?" })).getByRole("button", { name: "Delete card" }));
    expect(api).toHaveBeenCalledWith("/api/cards/1", { method: "DELETE" });
    expect(props.onDeleted).toHaveBeenCalledWith("1");
  });
});
