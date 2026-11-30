/**
 * Calendar, Notes, Companies, and the search palette (R24, R26, R27, R30). The API is mocked at
 * lib/apiClient (FE-16).
 */
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import MonthCalendar from "@/components/calendar/MonthCalendar";
import CompaniesView from "@/components/companies/CompaniesView";
import SearchPalette from "@/components/layout/SearchPalette";
import NotesView from "@/components/notes/NotesView";
import { apiClient } from "@/lib/apiClient";
import type { Board, CalendarCard, Note } from "@/types";
import { card } from "../helpers/board";

const push = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: jest.fn(), refresh: jest.fn() }) }));
jest.mock("@/lib/apiClient", () => ({ apiClient: jest.fn() }));
jest.mock("@/lib/toast", () => ({ showError: jest.fn(), showSuccess: jest.fn() }));
const mockAuth = { isAuthenticated: true, logout: () => {}, user: { id: "u1", name: "Muhamad Ihsan" } };
jest.mock("@/context/AuthContext", () => ({ useAuth: () => mockAuth }));

const api = jest.mocked(apiClient);

function board(id: string, name: string, role: "admin" | "member"): Board {
  return { id, name, key: name.slice(0, 3).toUpperCase(), company_id: null, owner_id: "u1", my_role: role, created_at: "", updated_at: "" };
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: new Date("2026-11-30T09:00:00Z"), advanceTimers: true });
});
afterEach(() => jest.useRealTimers());

describe("MonthCalendar (R24.3)", () => {
  const due: CalendarCard = {
    ...card("1", "todo", 1024, { title: "Fix the checkout bug", code: "WEB-5", due_date: "2026-11-30" }),
    board_id: "b1",
    board_name: "Website Redesign",
    column_name: "In Progress",
    column_color: "blue",
  };

  it("asks for the six weeks on screen and lists today's cards", async () => {
    api.mockResolvedValue([due]);
    render(<MonthCalendar boardId="b1" />);

    expect(api).toHaveBeenCalledWith("/api/calendar?from=2026-10-26&to=2026-12-06&board_id=b1");
    expect(screen.getByRole("heading", { name: "November 2026" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Monday 30 November" })).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: /Fix the checkout bug/ })).toHaveAttribute("href", "/boards/b1");
  });

  it("moves to the next month and back to today", async () => {
    api.mockResolvedValue([]);
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    render(<MonthCalendar />);

    await user.click(screen.getByRole("button", { name: "Next month" }));
    expect(screen.getByRole("heading", { name: "December 2026" })).toBeInTheDocument();
    expect(api).toHaveBeenLastCalledWith("/api/calendar?from=2026-11-30&to=2027-01-10");

    await user.click(screen.getByRole("button", { name: "Today" }));
    expect(screen.getByRole("heading", { name: "November 2026" })).toBeInTheDocument();
  });
});

describe("NotesView (R26.3, R26.4)", () => {
  const mine: Note = { id: "n1", board_id: "b1", title: "Launch checklist", content: "DNS Friday", author: { id: "u1", name: "Muhamad Ihsan" }, created_at: "", updated_at: "2026-11-29T10:00:00Z" };
  const theirs: Note = { ...mine, id: "n2", title: "Client feedback", author: { id: "u2", name: "Bea Santos" } };

  it("lets a User edit their own note but only read someone else's", async () => {
    api.mockResolvedValue([mine, theirs]);
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    render(<NotesView boards={[board("b1", "Website Redesign", "member")]} />);

    await user.click(await screen.findByRole("button", { name: /Client feedback/ }));
    expect(screen.getByText("Only the author and the board's Admins can edit this note.")).toBeInTheDocument();
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("button", { name: /Launch checklist/ }));
    expect(screen.getByRole("dialog", { name: "Edit note" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveValue("Launch checklist");
  });

  it("an Admin can edit anyone's note", async () => {
    api.mockResolvedValue([theirs]);
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    render(<NotesView boards={[board("b1", "Website Redesign", "admin")]} />);

    await user.click(await screen.findByRole("button", { name: /Client feedback/ }));
    expect(screen.getByRole("dialog", { name: "Edit note" })).toBeInTheDocument();
  });

  it("writes a new note (R26.2)", async () => {
    api.mockResolvedValueOnce([]).mockResolvedValueOnce({ ...mine, id: "n9", title: "Standup notes" });
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    render(<NotesView boards={[board("b1", "Website Redesign", "member")]} />);
    await screen.findByText("No notes on this board yet");

    await user.click(screen.getByRole("button", { name: "New note" }));
    await user.type(screen.getByRole("textbox", { name: "Title" }), "Standup notes");
    await user.click(screen.getByRole("button", { name: "Add note" }));

    expect(api).toHaveBeenLastCalledWith("/api/boards/b1/notes", { method: "POST", body: { title: "Standup notes", content: "" } });
    expect(await screen.findByRole("button", { name: /Standup notes/ })).toBeInTheDocument();
  });
});

describe("CompaniesView (R27.5)", () => {
  it("creates a company and links a board you're an Admin of (R27.1, R27.4)", async () => {
    api.mockResolvedValueOnce({ id: "co1", name: "Northwind Studio", created_at: "", boards: [] }).mockResolvedValueOnce({});
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    render(<CompaniesView initialCompanies={[]} boards={[board("b1", "Website Redesign", "admin"), board("b2", "Marketing Q4", "member")]} />);

    await user.click(screen.getByRole("button", { name: "New company" }));
    await user.type(screen.getByRole("textbox", { name: "Company name" }), "Northwind Studio");
    await user.click(screen.getByRole("button", { name: "Add company" }));
    expect(api).toHaveBeenCalledWith("/api/companies", { method: "POST", body: { name: "Northwind Studio" } });

    await user.click(await screen.findByRole("button", { name: "Link a board" }));
    expect(screen.queryByRole("button", { name: "Marketing Q4" })).not.toBeInTheDocument(); // not an Admin there
    await user.click(screen.getByRole("button", { name: "Website Redesign" }));

    expect(api).toHaveBeenLastCalledWith("/api/boards/b1", { method: "PATCH", body: { company_id: "co1" } });
    expect(await screen.findByRole("link", { name: "Website Redesign" })).toHaveAttribute("href", "/boards/b1");
  });
});

describe("SearchPalette (R30.3)", () => {
  it("searches 300 ms after typing and opens the first result on Enter", async () => {
    api.mockResolvedValue({
      boards: [],
      cards: [{ id: "c1", code: "WEB-4", title: "Rebuild the navigation bar", board_id: "b1", board_name: "Website Redesign", column_name: "In Progress" }],
    });
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    const onClose = jest.fn();
    render(<SearchPalette open onClose={onClose} />);
    const box = screen.getByRole("searchbox", { name: "Search boards and cards" });

    expect(box).toHaveFocus();
    await user.type(box, "nav");
    expect(api).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    expect(api).toHaveBeenCalledWith("/api/search?q=nav", expect.objectContaining({ signal: expect.any(AbortSignal) }));

    const results = await screen.findByRole("region", { name: "Cards" });
    expect(within(results).getByRole("link", { name: /WEB-4 Rebuild the navigation bar/ })).toHaveAttribute("href", "/boards/b1");
    await user.type(box, "{Enter}");
    expect(push).toHaveBeenCalledWith("/boards/b1");
    expect(onClose).toHaveBeenCalled();
  });

  it("waits for 2 characters", async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    render(<SearchPalette open onClose={jest.fn()} />);

    await user.type(screen.getByRole("searchbox"), "n");
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    expect(api).not.toHaveBeenCalled();
    expect(screen.getByText("Type at least 2 characters.")).toBeInTheDocument();
  });
});
