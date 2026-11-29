import { render, screen } from "@testing-library/react";
import BaseBadge from "@/components/shared/BaseBadge";

describe("BaseBadge", () => {
  it("always shows its text, so colour is never the only signal (FE-13)", () => {
    render(<BaseBadge color="red">Urgent</BaseBadge>);

    const badge = screen.getByText("Urgent");
    expect(badge).toBeVisible();
    expect(badge).toHaveAttribute("data-color", "red");
  });

  it("defaults to gray", () => {
    render(<BaseBadge>Draft</BaseBadge>);

    expect(screen.getByText("Draft")).toHaveAttribute("data-color", "gray");
  });

  it("hides the icon from screen readers", () => {
    render(<BaseBadge icon={<svg data-testid="badge-icon" />}>Low</BaseBadge>);

    expect(screen.getByTestId("badge-icon").parentElement).toHaveAttribute("aria-hidden", "true");
  });
});
