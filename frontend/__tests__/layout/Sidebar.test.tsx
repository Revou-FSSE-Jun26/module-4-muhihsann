import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Sidebar from "@/components/layout/Sidebar";
import { AuthProvider } from "@/context/AuthContext";
import { ShellContext } from "@/context/ShellContext";
import { LAST_BOARD_KEY } from "@/lib/lastBoard";
import type { Activity, Board, User } from "@/types";

let pathname = "/";
const replace = jest.fn();
jest.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useRouter: () => ({ replace, refresh: jest.fn(), push: jest.fn() }),
}));

const user: User = { id: "u1", name: "Muhammad Ihsan", email: "ihsan@example.com", created_at: "" };

function board(id: string, name: string, key: string): Board {
  return { id, name, key, company_id: null, owner_id: "u1", my_role: "admin", member_count: 1, created_at: "", updated_at: "" };
}

const boards = [board("b1", "Website Redesign", "WEB"), board("b2", "Marketing Q4", "MKT")];
const recent: Activity[] = [
  {
    id: "a1",
    type: "card_moved",
    detail: "WEB-36 to Done",
    board: { id: "b1", name: "Website Redesign" },
    card: { id: "c1", code: "WEB-36", title: "Hero image" },
    actor: { id: "u1", name: "Muhammad Ihsan" },
    created_at: "",
  },
];

const openCreateBoard = jest.fn();

function renderSidebar(props: Partial<Parameters<typeof Sidebar>[0]> = {}) {
  render(
    <AuthProvider initialToken="token" initialUser={user}>
      <ShellContext.Provider value={{ openCreateBoard, openCreateTask: jest.fn(), openSearch: jest.fn(), activeBoard: null, setActiveBoard: jest.fn() }}>
        <Sidebar boards={boards} recent={recent} open={false} onNavigate={jest.fn()} {...props} />
      </ShellContext.Provider>
    </AuthProvider>,
  );
  return screen.getByRole("complementary", { name: "Main navigation" });
}

beforeEach(() => {
  pathname = "/";
  window.localStorage.clear();
  jest.clearAllMocks();
});

describe("Sidebar (R32.1)", () => {
  it("links every page in the shell", () => {
    const nav = within(renderSidebar());

    for (const [name, href] of [
      ["Overview", "/"],
      ["Activity", "/activity"],
      ["Calendar", "/calendar"],
      ["Notes", "/notes"],
      ["Companies", "/companies"],
      ["Help Center", "/help"],
      ["Settings", "/settings"],
    ]) {
      expect(nav.getByRole("link", { name })).toHaveAttribute("href", href);
    }
  });

  it("marks the current page", () => {
    pathname = "/calendar";
    const nav = within(renderSidebar());

    expect(nav.getByRole("link", { name: "Calendar" })).toHaveAttribute("aria-current", "page");
    expect(nav.getByRole("link", { name: "Overview" })).not.toHaveAttribute("aria-current");
  });

  it("More opens My Tasks and Profile", async () => {
    const nav = within(renderSidebar());
    const more = nav.getByRole("button", { name: "More" });

    expect(nav.queryByRole("link", { name: "My Tasks" })).not.toBeInTheDocument(); // hidden
    await userEvent.click(more);

    expect(more).toHaveAttribute("aria-expanded", "true");
    expect(nav.getByRole("link", { name: "My Tasks" })).toHaveAttribute("href", "/my-tasks");
    expect(nav.getByRole("link", { name: "Profile" })).toHaveAttribute("href", "/profile");
  });

  it("Task opens the last board, or the first board when there is none", () => {
    renderSidebar();
    expect(screen.getByRole("link", { name: "Task" })).toHaveAttribute("href", "/boards/b1");
  });

  it("Task remembers the board opened last", () => {
    window.localStorage.setItem(LAST_BOARD_KEY, "b2");
    renderSidebar();
    expect(screen.getByRole("link", { name: "Task" })).toHaveAttribute("href", "/boards/b2");
  });

  it("lists the user's boards and recent activity", () => {
    const nav = within(renderSidebar());

    expect(nav.getByRole("link", { name: /Marketing Q4/ })).toHaveAttribute("href", "/boards/b2");
    expect(nav.getByRole("link", { name: /Moved WEB-36/ })).toHaveAttribute("href", "/boards/b1");
  });

  it("folds a section away", async () => {
    const nav = within(renderSidebar());

    await userEvent.click(nav.getByRole("button", { name: "Group Collections" }));

    expect(nav.queryByRole("link", { name: /Marketing Q4/ })).not.toBeInTheDocument();
  });

  it("New board opens the create-board form (R32.1)", async () => {
    const nav = within(renderSidebar());

    await userEvent.click(nav.getByRole("button", { name: "New board" }));

    expect(openCreateBoard).toHaveBeenCalledTimes(1);
  });

  it("logs out from the account menu (R3.2)", async () => {
    const nav = within(renderSidebar());

    await userEvent.click(nav.getByRole("button", { name: /Muhammad Ihsan/ }));
    await userEvent.click(nav.getByRole("button", { name: "Log out" }));

    expect(replace).toHaveBeenCalledWith("/login");
  });
});
