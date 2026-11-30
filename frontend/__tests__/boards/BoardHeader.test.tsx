import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BoardHeader from "@/components/boards/BoardHeader";
import { apiClient } from "@/lib/apiClient";
import { ApiError } from "@/lib/errors";
import { boardWith, column, members } from "../helpers/board";

const push = jest.fn();
const refresh = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh, replace: jest.fn() }) }));
jest.mock("@/lib/apiClient", () => ({ apiClient: jest.fn() }));
jest.mock("@/lib/toast", () => ({ showError: jest.fn(), showSuccess: jest.fn() }));
// One stable object, like the real AuthContext.
const mockAuth = { isAuthenticated: true, logout: () => {}, user: { id: "u1", name: "Muhamad Ihsan" } };
jest.mock("@/context/AuthContext", () => ({ useAuth: () => mockAuth }));

const api = jest.mocked(apiClient);
const board = (role: "admin" | "member") => boardWith([column("todo", "Not Started", 1024), column("done", "Completed", 2048)], role);

beforeEach(() => jest.clearAllMocks());

describe("BoardHeader", () => {
  it("shows Members to everyone, and Analytics and board options only to Admins (R11.6, FE-20)", () => {
    const { unmount } = render(<BoardHeader board={board("member")} members={members} />);
    expect(screen.getByRole("button", { name: "Members (2)" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Analytics" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Board options" })).not.toBeInTheDocument();
    unmount();

    render(<BoardHeader board={board("admin")} members={members} />);
    expect(screen.getByRole("button", { name: "Analytics" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Board options" })).toBeInTheDocument();
  });

  it("lists members with roles; a User can't change them (R12.1, R19.1)", async () => {
    render(<BoardHeader board={board("member")} members={members} />);

    await userEvent.click(screen.getByRole("button", { name: "Members (2)" }));
    const dialog = screen.getByRole("dialog", { name: "Members" });

    expect(within(dialog).getByText("Bea Santos")).toBeInTheDocument();
    expect(within(dialog).getByText("Admin")).toBeInTheDocument();
    expect(within(dialog).getByText("User")).toBeInTheDocument();
    expect(within(dialog).queryByRole("combobox")).not.toBeInTheDocument();
    expect(within(dialog).queryByRole("textbox", { name: "Email" })).not.toBeInTheDocument();
  });

  it("an Admin adds a member by email (R12.2)", async () => {
    api.mockResolvedValue({ user_id: "u9", name: "Daniel Lim", email: "daniel@revotask.dev", role: "member" });
    render(<BoardHeader board={board("admin")} members={members} />);

    await userEvent.click(screen.getByRole("button", { name: "Members (2)" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Email" }), "daniel@revotask.dev");
    await userEvent.click(screen.getByRole("button", { name: "Add" }));

    expect(api).toHaveBeenCalledWith("/api/boards/b1/members", {
      method: "POST",
      body: { email: "daniel@revotask.dev", role: "member" },
    });
    expect(await screen.findByText("Daniel Lim")).toBeInTheDocument();
    expect(refresh).toHaveBeenCalled();
  });

  it("puts an unknown email's 404 under the email field (R12.3)", async () => {
    api.mockRejectedValue(new ApiError(404, "No user with that email"));
    render(<BoardHeader board={board("admin")} members={members} />);

    await userEvent.click(screen.getByRole("button", { name: "Members (2)" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Email" }), "nobody@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Add" }));

    expect(screen.getByRole("textbox", { name: "Email" })).toHaveAccessibleDescription("No user with that email");
  });

  it("changes a role, and shows the last-admin refusal (R12.4, R12.6)", async () => {
    api
      .mockResolvedValueOnce({ ...members[1], role: "admin" })
      .mockRejectedValueOnce(new ApiError(400, "A board needs at least one admin"));
    render(<BoardHeader board={board("admin")} members={members} />);
    await userEvent.click(screen.getByRole("button", { name: "Members (2)" }));

    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Role for Bea Santos" }), "admin");
    expect(api).toHaveBeenCalledWith("/api/boards/b1/members/u2", { method: "PATCH", body: { role: "admin" } });

    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Role for Muhamad Ihsan" }), "member");
    expect(await screen.findByRole("alert")).toHaveTextContent("A board needs at least one admin");
  });

  it("removes a member (R12.5)", async () => {
    api.mockResolvedValue({ id: "u2", deleted: true });
    render(<BoardHeader board={board("admin")} members={members} />);
    await userEvent.click(screen.getByRole("button", { name: "Members (2)" }));

    await userEvent.click(screen.getByRole("button", { name: "Remove Bea Santos" }));

    expect(api).toHaveBeenCalledWith("/api/boards/b1/members/u2", { method: "DELETE" });
    expect(screen.queryByText("Bea Santos")).not.toBeInTheDocument();
  });

  it("renames the board and changes its key, sending only what changed (R4.3, R20.1)", async () => {
    api.mockResolvedValue({});
    render(<BoardHeader board={board("admin")} members={members} />);

    await userEvent.click(screen.getByRole("button", { name: "Board options" }));
    await userEvent.click(screen.getByRole("button", { name: "Rename or change key" }));
    const key = screen.getByRole("textbox", { name: "Card key" });
    await userEvent.clear(key);
    await userEvent.type(key, "site");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(api).toHaveBeenCalledWith("/api/boards/b1", { method: "PATCH", body: { key: "SITE" } });
  });

  it("rejects a bad key before sending", async () => {
    render(<BoardHeader board={board("admin")} members={members} />);
    await userEvent.click(screen.getByRole("button", { name: "Board options" }));
    await userEvent.click(screen.getByRole("button", { name: "Rename or change key" }));
    const key = screen.getByRole("textbox", { name: "Card key" });

    await userEvent.clear(key);
    await userEvent.type(key, "W3B");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(key).toHaveAccessibleDescription("Use 2 to 5 letters, A to Z.");
    expect(api).not.toHaveBeenCalled();
  });

  it("deletes the board after asking, then goes to the Dashboard (R4.4)", async () => {
    api.mockResolvedValue({ id: "b1", deleted: true });
    render(<BoardHeader board={board("admin")} members={members} />);

    await userEvent.click(screen.getByRole("button", { name: "Board options" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete board" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete board" }));

    expect(api).toHaveBeenCalledWith("/api/boards/b1", { method: "DELETE" });
    expect(push).toHaveBeenCalledWith("/");
  });

  it("shows analytics to an Admin (R11.6)", async () => {
    api.mockResolvedValue({
      cards_per_column: [
        { column_id: "todo", column_name: "Not Started", card_count: 3 },
        { column_id: "done", column_name: "Completed", card_count: 0 },
      ],
      completed_this_week: 2,
      week_start: "2026-11-30T00:00:00Z",
      member_activity: [{ user_id: "u1", name: "Muhamad Ihsan", cards_created: 3, cards_assigned: 1, comments: 4 }],
    });
    render(<BoardHeader board={board("admin")} members={members} />);

    await userEvent.click(screen.getByRole("button", { name: "Analytics" }));
    const dialog = screen.getByRole("dialog", { name: "Analytics" });

    expect(await within(dialog).findByText("3 in total", { exact: false })).toBeInTheDocument();
    expect(within(dialog).getByRole("heading", { name: "Completed this week" }).nextElementSibling).toHaveTextContent("2");
    expect(within(dialog).getByRole("row", { name: /Muhamad Ihsan 3 1 4/ })).toBeInTheDocument();
    expect(api).toHaveBeenCalledWith("/api/boards/b1/analytics");
  });
});
