import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CommentList from "@/components/comments/CommentList";
import { apiClient } from "@/lib/apiClient";
import type { Comment } from "@/types";

jest.mock("next/navigation", () => ({ useRouter: () => ({ replace: jest.fn(), refresh: jest.fn(), push: jest.fn() }) }));
jest.mock("@/lib/apiClient", () => ({ apiClient: jest.fn() }));
jest.mock("@/lib/toast", () => ({ showError: jest.fn(), showSuccess: jest.fn() }));
// One stable object, like the real AuthContext: a new logout() each render would re-run the loader.
const mockAuth = { isAuthenticated: true, logout: () => {}, user: { id: "u1", name: "Muhamad Ihsan" } };
jest.mock("@/context/AuthContext", () => ({ useAuth: () => mockAuth }));

const api = jest.mocked(apiClient);

function comment(id: string, authorId: string, name: string, content: string): Comment {
  return { id, card_id: "c1", content, author: { id: authorId, name }, created_at: "2026-11-29T10:00:00Z", updated_at: "2026-11-29T10:00:00Z" };
}

const mine = comment("k1", "u1", "Muhamad Ihsan", "I'll push the fix today.");
const theirs = comment("k2", "u2", "Sarah Tan", "Looks good on my phone.");

beforeEach(() => jest.clearAllMocks());

describe("CommentList (R9)", () => {
  it("loads the comments oldest first and shows Edit and Delete only on your own (R9.4, R9.9)", async () => {
    api.mockResolvedValueOnce([theirs, mine]);
    render(<CommentList cardId="c1" onCountChange={jest.fn()} />);

    const items = await screen.findAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Looks good on my phone.");
    expect(within(items[0]).queryByRole("button", { name: "Edit your comment" })).not.toBeInTheDocument();
    expect(within(items[1]).getByRole("button", { name: "Edit your comment" })).toBeInTheDocument();
    expect(within(items[1]).getByRole("button", { name: "Delete your comment" })).toBeInTheDocument();
  });

  it("posts a comment and adds it to the list (R9.1)", async () => {
    const onCountChange = jest.fn();
    api.mockResolvedValueOnce([]).mockResolvedValueOnce(comment("k3", "u1", "Muhamad Ihsan", "Merged."));
    render(<CommentList cardId="c1" onCountChange={onCountChange} />);
    await screen.findByText("No comments yet.");

    await userEvent.type(screen.getByTestId("comment-input"), "  Merged.  ");
    await userEvent.click(screen.getByRole("button", { name: "Post comment" }));

    expect(api).toHaveBeenLastCalledWith("/api/cards/c1/comments", { method: "POST", body: { content: "Merged." } });
    expect(await screen.findByText("Merged.")).toBeInTheDocument();
    expect(onCountChange).toHaveBeenCalledWith(1);
  });

  it("won't post a blank comment (R9.2)", async () => {
    api.mockResolvedValueOnce([]);
    render(<CommentList cardId="c1" onCountChange={jest.fn()} />);
    await screen.findByText("No comments yet.");

    await userEvent.type(screen.getByTestId("comment-input"), "   ");
    await userEvent.click(screen.getByRole("button", { name: "Post comment" }));

    expect(screen.getByTestId("comment-input")).toHaveAccessibleDescription("Write a comment first.");
    expect(api).toHaveBeenCalledTimes(1); // only the initial load
  });

  it("doesn't call a comment edited when its timestamps differ by microseconds", async () => {
    api.mockResolvedValueOnce([{ ...mine, updated_at: "2026-11-29T10:00:00.000004Z" }]);
    render(<CommentList cardId="c1" onCountChange={jest.fn()} />);

    await screen.findByText("I'll push the fix today.");
    expect(screen.queryByText(/edited/)).not.toBeInTheDocument();
  });

  it("edits your comment in place (R9.5, R9.9)", async () => {
    api.mockResolvedValueOnce([mine]).mockResolvedValueOnce({ ...mine, content: "Fix is merged.", updated_at: "2026-11-29T11:00:00Z" });
    render(<CommentList cardId="c1" onCountChange={jest.fn()} />);

    await userEvent.click(await screen.findByRole("button", { name: "Edit your comment" }));
    const box = screen.getByRole("textbox", { name: "Edit comment" });
    await userEvent.clear(box);
    await userEvent.type(box, "Fix is merged.");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(api).toHaveBeenLastCalledWith("/api/comments/k1", { method: "PATCH", body: { content: "Fix is merged." } });
    expect(await screen.findByText("Fix is merged.")).toBeInTheDocument();
    expect(screen.getByText(/edited/)).toBeInTheDocument();
  });

  it("deletes your comment (R9.6)", async () => {
    const onCountChange = jest.fn();
    api.mockResolvedValueOnce([mine]).mockResolvedValueOnce({ id: "k1", deleted: true });
    render(<CommentList cardId="c1" onCountChange={onCountChange} />);

    await userEvent.click(await screen.findByRole("button", { name: "Delete your comment" }));

    expect(api).toHaveBeenLastCalledWith("/api/comments/k1", { method: "DELETE" });
    expect(await screen.findByText("No comments yet.")).toBeInTheDocument();
    expect(onCountChange).toHaveBeenCalledWith(-1);
  });
});
