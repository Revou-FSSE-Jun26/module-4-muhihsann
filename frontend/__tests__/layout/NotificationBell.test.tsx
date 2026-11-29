import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import NotificationBell from "@/components/layout/NotificationBell";
import { AuthProvider } from "@/context/AuthContext";
import { POLL_MS } from "@/hooks/useNotifications";
import { apiClient } from "@/lib/apiClient";
import type { Notification, NotificationPage, User } from "@/types";

const push = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: jest.fn(), refresh: jest.fn() }) }));
jest.mock("@/lib/apiClient", () => ({ apiClient: jest.fn() }));
jest.mock("@/lib/toast", () => ({ showError: jest.fn(), showSuccess: jest.fn() }));

const api = jest.mocked(apiClient);
const user: User = { id: "u1", name: "Ihsan", email: "ihsan@example.com", created_at: "" };

function note(id: string, is_read: boolean, message: string): Notification {
  return { id, type: "card_assigned", message, board_id: "b1", card_id: "c1", is_read, created_at: new Date().toISOString() };
}

function page(items: Notification[], unread: number): NotificationPage {
  return { items, page: 1, per_page: 10, total: items.length, unread_count: unread };
}

function renderBell() {
  return render(
    <AuthProvider initialToken="token" initialUser={user}>
      <NotificationBell />
    </AuthProvider>,
  );
}

beforeEach(() => jest.clearAllMocks());

describe("NotificationBell (R10.6, R10.7, FE-16)", () => {
  it("shows the unread count in the badge and the button's name", async () => {
    api.mockResolvedValue(page([note("n1", false, "Bea assigned you to Fix login"), note("n2", false, "x"), note("n3", true, "y")], 2));
    renderBell();

    const bell = await screen.findByRole("button", { name: "Notifications, 2 unread" });
    expect(within(bell).getByTestId("notification-badge")).toHaveTextContent("2");
    expect(api).toHaveBeenCalledWith("/api/notifications?per_page=10");
  });

  it("hides the badge at 0", async () => {
    api.mockResolvedValue(page([note("n1", true, "Old news")], 0));
    renderBell();

    await screen.findByRole("button", { name: "Notifications, 0 unread" });
    expect(screen.queryByTestId("notification-badge")).not.toBeInTheDocument();
  });

  it("marks a notification read, lowers the count, and opens its board", async () => {
    api.mockResolvedValueOnce(page([note("n1", false, "Bea assigned you to Fix login")], 1));
    api.mockResolvedValueOnce(note("n1", true, "Bea assigned you to Fix login"));
    renderBell();

    await userEvent.click(await screen.findByRole("button", { name: "Notifications, 1 unread" }));
    await userEvent.click(screen.getByRole("button", { name: /Bea assigned you to Fix login/ }));

    expect(api).toHaveBeenLastCalledWith("/api/notifications/n1/read", { method: "PATCH" });
    expect(screen.getByRole("button", { name: "Notifications, 0 unread" })).toBeInTheDocument();
    expect(screen.queryByTestId("notification-badge")).not.toBeInTheDocument();
    expect(push).toHaveBeenCalledWith("/boards/b1");
  });

  it("closes the list on Escape", async () => {
    api.mockResolvedValue(page([], 0));
    renderBell();
    const bell = await screen.findByRole("button", { name: "Notifications, 0 unread" });

    await userEvent.click(bell);
    expect(screen.getByText("You're all caught up.")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");

    expect(screen.queryByText("You're all caught up.")).not.toBeInTheDocument();
    expect(bell).toHaveAttribute("aria-expanded", "false");
  });
});

describe("useNotifications polling (FE-10)", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("fetches on mount, every 30 s after that, and stops on unmount", async () => {
    api.mockResolvedValue(page([], 0));
    const { unmount } = renderBell();
    await act(async () => {});
    expect(api).toHaveBeenCalledTimes(1);

    await act(async () => {
      jest.advanceTimersByTime(POLL_MS);
    });
    expect(api).toHaveBeenCalledTimes(2);

    unmount();
    await act(async () => {
      jest.advanceTimersByTime(POLL_MS * 3);
    });
    expect(api).toHaveBeenCalledTimes(2);
  });

  it("does not poll while signed out", async () => {
    render(
      <AuthProvider initialToken={null} initialUser={null}>
        <NotificationBell />
      </AuthProvider>,
    );
    await act(async () => {
      jest.advanceTimersByTime(POLL_MS * 2);
    });
    expect(api).not.toHaveBeenCalled();
  });
});
