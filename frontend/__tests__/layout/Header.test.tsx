import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Header from "@/components/layout/Header";
import { AuthProvider } from "@/context/AuthContext";
import { ShellContext } from "@/context/ShellContext";
import type { Board, User } from "@/types";

let pathname = "/";
jest.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useRouter: () => ({ replace: jest.fn(), refresh: jest.fn(), push: jest.fn() }),
}));
// The bell polls the API on its own and has its own tests; here it's a stand-in.
jest.mock("@/components/layout/NotificationBell", () => ({
  __esModule: true,
  default: () => <button type="button">Notifications</button>,
}));

const user: User = { id: "u1", name: "Ihsan", email: "ihsan@example.com", created_at: "" };
const boards: Board[] = [
  { id: "b1", name: "Website Redesign", key: "WEB", company_id: null, owner_id: "u1", my_role: "admin", created_at: "", updated_at: "" },
];

const openCreateTask = jest.fn();

function renderHeader(onOpenDrawer = jest.fn()) {
  render(
    <AuthProvider initialToken="token" initialUser={user}>
      <ShellContext.Provider value={{ openCreateBoard: jest.fn(), openCreateTask, openSearch: jest.fn(), activeBoard: null, setActiveBoard: jest.fn() }}>
        <Header boards={boards} drawerOpen={false} onOpenDrawer={onOpenDrawer} />
      </ShellContext.Provider>
    </AuthProvider>,
  );
  return onOpenDrawer;
}

beforeEach(() => {
  pathname = "/";
});

describe("Header (R32.3)", () => {
  it("shows where you are", () => {
    renderHeader();
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(crumbs).toHaveTextContent("Dashboard/Overview");
  });

  it("names the board on a board page", () => {
    pathname = "/boards/b1";
    renderHeader();
    expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toHaveTextContent("Task/Website Redesign");
  });

  it("has the bell and a Help link", () => {
    renderHeader();
    expect(screen.getByRole("button", { name: "Notifications" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Help and support" })).toHaveAttribute("href", "/help");
  });

  it("the menu button opens the drawer (R32.2)", async () => {
    const onOpenDrawer = renderHeader();
    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));
    expect(onOpenDrawer).toHaveBeenCalledTimes(1);
  });

  it("has Create Task (R32.3)", async () => {
    renderHeader();
    await userEvent.click(screen.getByRole("button", { name: "Create task" }));
    expect(openCreateTask).toHaveBeenCalledTimes(1);
  });
});
