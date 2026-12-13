// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Modal from "@/components/ui/Modal";

function ModalHarness() {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Open Modal
      </button>
      <Modal open={open} onClose={() => setOpen(false)} titleId="test-title">
        <h2 id="test-title">Confirm Action</h2>
        <button type="button" onClick={() => setOpen(false)}>
          Cancel
        </button>
        <button type="button">Proceed</button>
      </Modal>
    </div>
  );
}

describe("Accessible Modal", () => {
  afterEach(() => {
    cleanup();
    document.body.style.overflow = "";
  });

  it("sets dialog ARIA attributes, traps focus, closes on Escape, and restores focus", async () => {
    const user = userEvent.setup();
    render(<ModalHarness />);

    const trigger = screen.getByRole("button", { name: "Open Modal" });
    await user.click(trigger);

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAttribute("aria-labelledby", "test-title");
    expect(document.body.style.overflow).toBe("hidden");

    const cancelButton = screen.getByRole("button", { name: "Cancel" });
    const proceedButton = screen.getByRole("button", { name: "Proceed" });
    expect(cancelButton).toHaveFocus();

    await user.tab();
    expect(proceedButton).toHaveFocus();

    await user.tab();
    expect(cancelButton).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
    expect(trigger).toHaveFocus();
  });
});
