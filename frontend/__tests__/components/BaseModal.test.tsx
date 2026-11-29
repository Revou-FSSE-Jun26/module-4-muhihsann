import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import BaseButton from "@/components/shared/BaseButton";
import BaseModal from "@/components/shared/BaseModal";

/** A page with a button that opens a small form in the modal. */
function Harness({ onClose }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  const close = () => {
    onClose?.();
    setOpen(false);
  };
  return (
    <>
      <BaseButton onClick={() => setOpen(true)}>New card</BaseButton>
      <BaseModal
        open={open}
        onClose={close}
        title="Create card"
        description="Add a card to this column."
        footer={<BaseButton type="submit">Create</BaseButton>}
      >
        <label>
          Title
          <input name="title" />
        </label>
      </BaseModal>
    </>
  );
}

async function openModal() {
  await userEvent.click(screen.getByRole("button", { name: "New card" }));
  return screen.getByRole("dialog", { name: "Create card" });
}

describe("BaseModal", () => {
  it("renders nothing while closed", () => {
    render(<Harness />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens as a modal dialog named by its title and described by its description", async () => {
    render(<Harness />);

    const dialog = await openModal();

    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAccessibleDescription("Add a card to this column.");
  });

  it("moves focus to the first field", async () => {
    render(<Harness />);

    await openModal();

    expect(screen.getByRole("textbox", { name: "Title" })).toHaveFocus();
  });

  it("closes on Escape and returns focus to the button that opened it", async () => {
    const onClose = jest.fn();
    render(<Harness onClose={onClose} />);
    await openModal();

    await userEvent.keyboard("{Escape}");

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New card" })).toHaveFocus();
  });

  it("closes from the Close button", async () => {
    render(<Harness />);
    await openModal();

    await userEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes on a backdrop press but not on a press inside the panel", async () => {
    render(<Harness />);
    const dialog = await openModal();

    fireEvent.mouseDown(dialog);
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.mouseDown(dialog.parentElement as HTMLElement);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("keeps Tab and Shift+Tab inside the dialog", async () => {
    render(<Harness />);
    await openModal();
    const close = screen.getByRole("button", { name: "Close" });
    const title = screen.getByRole("textbox", { name: "Title" });
    const create = screen.getByRole("button", { name: "Create" });

    // Tab order inside the panel: Close, Title, Create. Focus starts on Title.
    await userEvent.tab();
    expect(create).toHaveFocus();
    await userEvent.tab();
    expect(close).toHaveFocus(); // wrapped from the last item to the first
    await userEvent.tab({ shift: true });
    expect(create).toHaveFocus(); // wrapped from the first item to the last
    await userEvent.tab({ shift: true });
    expect(title).toHaveFocus();
  });
});
