import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TimeLog from "@/components/cards/TimeLog";
import { apiClient } from "@/lib/apiClient";

jest.mock("next/navigation", () => ({ useRouter: () => ({ replace: jest.fn(), refresh: jest.fn(), push: jest.fn() }) }));
jest.mock("@/lib/apiClient", () => ({ apiClient: jest.fn() }));
jest.mock("@/lib/toast", () => ({ showError: jest.fn(), showSuccess: jest.fn() }));
// One stable object, like the real AuthContext: a new logout() each render would re-run the loader.
const mockAuth = { isAuthenticated: true, logout: () => {} };
jest.mock("@/context/AuthContext", () => ({ useAuth: () => mockAuth }));

const api = jest.mocked(apiClient);

beforeEach(() => jest.clearAllMocks());

describe("TimeLog (R21)", () => {
  it("shows your minutes this week and logs more (R21.4)", async () => {
    const onLogged = jest.fn();
    api
      .mockResolvedValueOnce({ items: [], total_minutes: 120, my_week_minutes: 90 })
      .mockResolvedValueOnce({ id: "t1", card_id: "c1", minutes: 45, note: "Testing", author: { id: "u1", name: "Muhamad Ihsan" }, logged_at: "2026-11-29T10:00:00Z" });
    render(<TimeLog cardId="c1" onLogged={onLogged} />);

    expect(await screen.findByText("1h 30m")).toBeInTheDocument();
    await userEvent.type(screen.getByRole("textbox", { name: "Minutes" }), "45");
    await userEvent.type(screen.getByRole("textbox", { name: "Note" }), "Testing");
    await userEvent.click(screen.getByRole("button", { name: "Log time" }));

    expect(api).toHaveBeenLastCalledWith("/api/cards/c1/time", { method: "POST", body: { minutes: 45, note: "Testing" } });
    expect(await screen.findByText("2h 15m")).toBeInTheDocument();
    expect(onLogged).toHaveBeenCalled();
  });

  it.each(["0", "1441", "2.5", "abc"])("rejects %p minutes before sending (R21.2)", async (value) => {
    api.mockResolvedValueOnce({ items: [], total_minutes: 0, my_week_minutes: 0 });
    render(<TimeLog cardId="c1" onLogged={jest.fn()} />);

    await userEvent.type(screen.getByRole("textbox", { name: "Minutes" }), value);
    await userEvent.click(screen.getByRole("button", { name: "Log time" }));

    expect(screen.getByRole("textbox", { name: "Minutes" })).toHaveAccessibleDescription("Enter whole minutes from 1 to 1440.");
    expect(api).toHaveBeenCalledTimes(1);
  });
});
