import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import KanbanBoard from "@/components/boards/KanbanBoard";
import { ShellContext } from "@/context/ShellContext";
import { apiClient } from "@/lib/apiClient";
import { boardWith, card, column, members } from "../helpers/board";

jest.mock("next/navigation", () => ({ useRouter: () => ({ replace: jest.fn(), refresh: jest.fn(), push: jest.fn() }) }));
jest.mock("@/lib/apiClient", () => ({ apiClient: jest.fn() }));
jest.mock("@/lib/toast", () => ({ showError: jest.fn(), showSuccess: jest.fn() }));
jest.mock("@/context/AuthContext", () => ({ useAuth: () => ({ isAuthenticated: true, logout: jest.fn() }) }));

const columns = () => [
  column("todo", "Not Started", 1024, [
    card("1", "todo", 1024, { title: "Fix the checkout bug", priority: "urgent" }),
    card("2", "todo", 2048, { title: "Draft pricing copy", priority: "low" }),
  ]),
  column("done", "Completed", 2048, [card("3", "done", 1024, { title: "Set up analytics", priority: "high" })]),
];

const setActiveBoard = jest.fn();

function renderBoard(role: "admin" | "member") {
  render(
    <ShellContext.Provider value={{ openCreateBoard: jest.fn(), openCreateTask: jest.fn(), openSearch: jest.fn(), activeBoard: null, setActiveBoard }}>
      <KanbanBoard board={boardWith(columns(), role)} members={members} openAddCardOnLoad={false} />
    </ShellContext.Provider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  window.localStorage.clear();
});

describe("KanbanBoard", () => {
  it("shows each column with its cards and count", () => {
    renderBoard("admin");
    const todo = screen.getByRole("region", { name: /Not Started/ });

    expect(within(todo).getAllByRole("article")).toHaveLength(2);
    expect(within(todo).getByRole("heading", { level: 2 })).toHaveTextContent("Not Started2 cards");
    expect(screen.getByRole("article", { name: "WEB-1: Fix the checkout bug" })).toHaveTextContent("Urgent");
  });

  it("gives an Admin the column menu and Add column (R19.5)", () => {
    renderBoard("admin");

    expect(screen.getByRole("button", { name: "Not Started column options" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add column" })).toBeInTheDocument();
  });

  it("hides column controls from a User, who can still add and drag cards (R19.7)", () => {
    renderBoard("member");

    expect(screen.queryByRole("button", { name: /column options/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add column" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New card in Not Started" })).toBeInTheDocument();
    expect(screen.getByTestId("card-1")).toHaveAttribute("draggable", "true");
  });

  it("filters by title 300 ms after typing, and says when nothing matches (R14)", async () => {
    jest.useFakeTimers();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderBoard("admin");
    const search = screen.getByTestId("search-input");

    await user.type(search, "checkout");
    expect(screen.getAllByRole("article")).toHaveLength(3); // not yet
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.getByTestId("card-1")).toHaveAttribute("draggable", "false"); // R31.2
    expect(screen.getByRole("status")).toHaveTextContent("Clear the search and filter to move cards.");

    await user.clear(search);
    await user.type(search, "zzz");
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    expect(screen.queryAllByRole("article")).toHaveLength(0);
    expect(screen.getByRole("status")).toHaveTextContent("No cards match.");
    jest.useRealTimers();
  });

  it("filters by priority (R31.1)", async () => {
    renderBoard("admin");

    await userEvent.click(screen.getByRole("button", { name: "Filter" }));
    await userEvent.click(screen.getByRole("button", { name: "Low" }));

    expect(screen.getAllByRole("article").map((a) => a.getAttribute("aria-label"))).toEqual(["WEB-2: Draft pricing copy"]);
  });

  it("New opens the add-card form for that column", async () => {
    renderBoard("member");

    await userEvent.click(screen.getByRole("button", { name: "New card in Completed" }));

    const dialog = screen.getByRole("dialog", { name: "New card" });
    expect(within(dialog).getByRole("combobox", { name: "Column" })).toHaveValue("done");
  });

  it("creates a card and adds it to the column (R7.1)", async () => {
    jest.mocked(apiClient).mockResolvedValue(card("9", "todo", 3072, { title: "Write release notes", code: "WEB-9" }));
    renderBoard("admin");

    await userEvent.click(screen.getByRole("button", { name: "New card in Not Started" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Title" }), "Write release notes");
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Priority" }), "high");
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Assignee" }), "u2");
    await userEvent.click(screen.getByRole("button", { name: "Create card" }));

    expect(apiClient).toHaveBeenCalledWith("/api/columns/todo/cards", {
      method: "POST",
      body: { title: "Write release notes", description: null, priority: "high", due_date: null, assignee_id: "u2" },
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: /Not Started/ })).getAllByRole("article")).toHaveLength(3);
  });

  it("tells the shell about the board, for the top bar (R32.3)", () => {
    renderBoard("admin");
    expect(setActiveBoard).toHaveBeenCalledWith(expect.objectContaining({ id: "b1", members }));
  });
});
