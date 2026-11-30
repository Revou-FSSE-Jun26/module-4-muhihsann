/**
 * Task 19.6: a move updates the board at once, saves with the midpoint order, and puts the card
 * back when the API refuses it (R8.4, R8.5, FE-09). jsdom has no layout and its drag events carry
 * no pointer position, so a drop always lands at the top of the column (order = first / 2).
 */
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useRef } from "react";
import CardItem from "@/components/cards/CardItem";
import { useDragAndDrop } from "@/hooks/useDragAndDrop";
import { apiClient } from "@/lib/apiClient";
import { ApiError } from "@/lib/errors";
import { showError } from "@/lib/toast";
import type { ColumnWithCards } from "@/types";
import { card, column } from "../helpers/board";

jest.mock("next/navigation", () => ({ useRouter: () => ({ replace: jest.fn(), refresh: jest.fn(), push: jest.fn() }) }));
jest.mock("@/lib/apiClient", () => ({ apiClient: jest.fn() }));
jest.mock("@/lib/toast", () => ({ showError: jest.fn(), showSuccess: jest.fn() }));
jest.mock("@/context/AuthContext", () => ({ useAuth: () => ({ isAuthenticated: true, logout: jest.fn() }) }));

const api = jest.mocked(apiClient);

function Board({ initial }: { initial: ColumnWithCards[] }) {
  const root = useRef<HTMLDivElement>(null);
  const dnd = useDragAndDrop(initial, { rootRef: root, enabled: true });
  return (
    <div ref={root}>
      {dnd.columns.map((col) => (
        <section key={col.id} aria-label={col.name} {...dnd.columnHandlers(col.id)}>
          <div data-card-list>
            {col.cards.map((c, i) => (
              <CardItem
                key={c.id}
                card={c}
                today="2026-11-29"
                hidden={dnd.drag?.cardId === c.id}
                dragProps={dnd.cardHandlers(c, col.id, i)}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

const initial = () => [
  column("todo", "Not Started", 1024, [card("1", "todo", 1024), card("2", "todo", 2048)]),
  column("done", "Completed", 2048, [card("3", "done", 1024)]),
];

const dataTransfer = () => ({ setData: jest.fn(), setDragImage: jest.fn(), effectAllowed: "", dropEffect: "" });

async function dragCard(cardId: string, toColumn: string) {
  const el = screen.getByTestId(`card-${cardId}`);
  const target = screen.getByRole("region", { name: toColumn });
  fireEvent.dragStart(el, { dataTransfer: dataTransfer(), clientX: 5, clientY: 5 });
  await act(async () => {
    await new Promise((r) => requestAnimationFrame(() => r(null)));
  });
  fireEvent.dragOver(target, { dataTransfer: dataTransfer(), clientY: 50 });
  await act(async () => {
    fireEvent.drop(target, { dataTransfer: dataTransfer() });
  });
}

const cardsIn = (name: string) =>
  within(screen.getByRole("region", { name })).queryAllByRole("article").map((a) => a.getAttribute("data-card-id"));

beforeEach(() => jest.clearAllMocks());

describe("useDragAndDrop", () => {
  it("moves the card at once and saves the midpoint order", async () => {
    api.mockResolvedValue({ card: card("1", "done", 512), rebalanced: [] });
    render(<Board initial={initial()} />);

    await dragCard("1", "Completed");

    expect(cardsIn("Completed")).toEqual(["1", "3"]);
    expect(cardsIn("Not Started")).toEqual(["2"]);
    expect(api).toHaveBeenCalledWith("/api/cards/1/position", { method: "PATCH", body: { column_id: "done", order: 512 } });
  });

  it("puts the card back and shows a toast when the move fails (R8.5)", async () => {
    let reject: (e: unknown) => void = () => {};
    api.mockReturnValue(new Promise((_, r) => (reject = r)));
    render(<Board initial={initial()} />);

    await dragCard("1", "Completed");
    expect(cardsIn("Completed")).toEqual(["1", "3"]); // optimistic

    await act(async () => reject(new ApiError(403, "Forbidden")));

    expect(cardsIn("Not Started")).toEqual(["1", "2"]); // back in its old place
    expect(cardsIn("Completed")).toEqual(["3"]);
    expect(showError).toHaveBeenCalledWith("You don't have permission to do that.");
  });

  it("does nothing when a drag is cancelled", async () => {
    render(<Board initial={initial()} />);
    const el = screen.getByTestId("card-1");

    fireEvent.dragStart(el, { dataTransfer: dataTransfer() });
    await act(async () => {
      await new Promise((r) => requestAnimationFrame(() => r(null)));
    });
    await act(async () => {
      fireEvent.dragEnd(el);
    });

    expect(cardsIn("Not Started")).toEqual(["1", "2"]);
    expect(api).not.toHaveBeenCalled();
  });
});
