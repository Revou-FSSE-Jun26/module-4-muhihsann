import { render, screen, within } from "@testing-library/react";
import StatCards from "@/components/dashboard/StatCards";

const stats = {
  active_users: 4,
  active_projects: 2,
  total_tasks: 38,
  pending_tasks: 23,
  time_tracked_week_minutes: 750,
};

describe("StatCards (R22.3)", () => {
  it("shows the five numbers with their labels", () => {
    render(<StatCards stats={stats} />);
    const list = screen.getByRole("list", { name: "Your workload" });
    const items = within(list).getAllByRole("listitem");

    expect(items).toHaveLength(5);
    expect(items[0]).toHaveTextContent("4Active Users");
    expect(items[1]).toHaveTextContent("2Active Projects");
    expect(items[2]).toHaveTextContent("38Number of Tasks");
    expect(items[3]).toHaveTextContent("23Pending Tasks");
    expect(items[4]).toHaveTextContent("12h 30mTime Tracked (Week)");
  });

  it("links each View Details to where the number comes from", () => {
    render(<StatCards stats={stats} />);

    expect(screen.getByRole("link", { name: "View details: Active Users" })).toHaveAttribute("href", "/activity");
    expect(screen.getByRole("link", { name: "View details: Active Projects" })).toHaveAttribute("href", "/#boards");
    for (const label of ["Number of Tasks", "Pending Tasks", "Time Tracked (Week)"]) {
      expect(screen.getByRole("link", { name: `View details: ${label}` })).toHaveAttribute("href", "/my-tasks");
    }
  });
});
