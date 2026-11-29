import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BaseButton from "@/components/shared/BaseButton";

describe("BaseButton", () => {
  it("renders each variant as a button with its label", () => {
    render(
      <>
        <BaseButton>Save</BaseButton>
        <BaseButton variant="secondary">Cancel</BaseButton>
        <BaseButton variant="destructive">Delete</BaseButton>
      </>,
    );

    expect(screen.getByRole("button", { name: "Save" })).toHaveAttribute("data-variant", "primary");
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveAttribute("data-variant", "secondary");
    expect(screen.getByRole("button", { name: "Delete" })).toHaveAttribute("data-variant", "destructive");
  });

  it("is type=button by default so it never submits a form by accident", () => {
    render(
      <form>
        <BaseButton>Plain</BaseButton>
        <BaseButton type="submit">Send</BaseButton>
      </form>,
    );

    expect(screen.getByRole("button", { name: "Plain" })).toHaveAttribute("type", "button");
    expect(screen.getByRole("button", { name: "Send" })).toHaveAttribute("type", "submit");
  });

  it("calls onClick when pressed", async () => {
    const onClick = jest.fn();
    render(<BaseButton onClick={onClick}>Save</BaseButton>);

    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("is disabled and busy while loading, and ignores clicks", async () => {
    const onClick = jest.fn();
    render(
      <BaseButton loading onClick={onClick}>
        Save
      </BaseButton>,
    );
    const button = screen.getByRole("button", { name: "Save" });

    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });
});
