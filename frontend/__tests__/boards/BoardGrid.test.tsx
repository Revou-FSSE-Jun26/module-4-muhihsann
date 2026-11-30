import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BoardGrid from "@/components/boards/BoardGrid";
import { ShellContext } from "@/context/ShellContext";
import type { Board } from "@/types";

function board(overrides: Partial<Board>): Board {
  return {
    id: "b1",
    name: "Website Redesign",
    key: "WEB",
    company_id: null,
    owner_id: "u1",
    my_role: "admin",
    member_count: 3,
    created_at: "2026-11-01T00:00:00Z",
    updated_at: "2026-11-29T08:00:00Z",
    ...overrides,
  };
}

function renderGrid(boards: Board[]) {
  const openCreateBoard = jest.fn();
  render(
    <ShellContext.Provider value={{ openCreateBoard, openCreateTask: jest.fn(), openSearch: jest.fn(), activeBoard: null, setActiveBoard: jest.fn() }}>
      <BoardGrid boards={boards} />
    </ShellContext.Provider>,
  );
  return openCreateBoard;
}

describe("BoardGrid (R4.2, R4.7)", () => {
  it("links each board and shows its role, members, and last update", () => {
    renderGrid([board({}), board({ id: "b2", name: "Marketing Q4", key: "MKT", my_role: "member", member_count: 1 })]);
    const tiles = screen.getAllByTestId("board-card");

    expect(tiles).toHaveLength(2);
    expect(tiles[0]).toHaveAttribute("href", "/boards/b1");
    expect(tiles[0]).toHaveTextContent("Website Redesign");
    expect(tiles[0]).toHaveTextContent("Admin");
    expect(tiles[0]).toHaveTextContent("3 members");
    expect(tiles[0]).toHaveTextContent("Updated 29 Nov 2026");
    expect(tiles[1]).toHaveTextContent("User"); // "member" is shown as User (R19.1)
    expect(tiles[1]).toHaveTextContent("1 member");
  });

  it("the New board tile opens the create-board form", async () => {
    const openCreateBoard = renderGrid([board({})]);

    await userEvent.click(screen.getByRole("button", { name: "New board" }));

    expect(openCreateBoard).toHaveBeenCalledTimes(1);
  });

  it("explains the empty state and offers to create a board", async () => {
    const openCreateBoard = renderGrid([]);

    expect(screen.getByText("No boards yet")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "New board" }));
    expect(openCreateBoard).toHaveBeenCalledTimes(1);
  });
});
