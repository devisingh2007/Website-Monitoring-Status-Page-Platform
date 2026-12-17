// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LandingFaq from "@/components/landing/LandingFaq";
import LandingHeader from "@/components/landing/LandingHeader";
import LandingPreview from "@/components/landing/LandingPreview";
import { FAQ_ITEMS } from "@/components/landing/landing-data";

vi.mock("next/image", () => ({
  default: function MockImage({ src, alt }: { src: string; alt: string }) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} />;
  },
}));

describe("Landing page components", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("supports endpoint selection, range toggles, keyboard tab navigation, and maintenance simulation", async () => {
    const user = userEvent.setup();
    render(<LandingPreview />);

    expect(screen.getByText("1,152")).toBeInTheDocument();
    expect(
      screen.getByText("Public API Gateway — Availability & Latency"),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /Marketing Website/i }),
    );
    expect(
      screen.getByText("Marketing Website — Availability & Latency"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "30d" }));
    expect(screen.getByText("99.91%")).toBeInTheDocument();
    expect(screen.getByText("34,560")).toBeInTheDocument();

    const workspaceTab = screen.getByRole("tab", { name: "Workspace" });
    const incidentsTab = screen.getByRole("tab", { name: "Incidents" });
    const statusTab = screen.getByRole("tab", { name: "Status" });

    workspaceTab.focus();
    await user.keyboard("{ArrowRight}");
    expect(incidentsTab).toHaveFocus();
    expect(incidentsTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Public API Gateway is down")).toBeVisible();

    await user.keyboard("{ArrowRight}");
    expect(statusTab).toHaveFocus();
    expect(statusTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("All Systems Operational")).toBeVisible();

    await user.click(
      screen.getByRole("button", { name: "Simulate Maintenance" }),
    );
    expect(screen.getByText("Scheduled Maintenance Underway")).toBeVisible();

    await user.keyboard("{Home}");
    statusTab.focus();
    await user.keyboard("{Home}");
    expect(workspaceTab).toHaveFocus();
    expect(workspaceTab).toHaveAttribute("aria-selected", "true");
  });

  it("toggles FAQ disclosures and reveals matched content on beforematch", async () => {
    const user = userEvent.setup();
    render(<LandingFaq items={FAQ_ITEMS} />);

    const firstButton = screen.getByRole("button", {
      name: FAQ_ITEMS[0].question,
    });
    const secondButton = screen.getByRole("button", {
      name: FAQ_ITEMS[1].question,
    });

    expect(firstButton).toHaveAttribute("aria-expanded", "true");
    expect(secondButton).toHaveAttribute("aria-expanded", "false");

    const secondPanel = document.getElementById(`faq-panel-${FAQ_ITEMS[1].id}`);
    expect(secondPanel).toHaveAttribute("hidden", "until-found");

    await user.click(secondButton);
    expect(firstButton).toHaveAttribute("aria-expanded", "false");
    expect(secondButton).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(FAQ_ITEMS[1].answer)).toBeVisible();

    await user.click(secondButton);
    expect(secondButton).toHaveAttribute("aria-expanded", "false");

    // Browser Find-in-Page fires beforematch on a hidden="until-found" panel
    if (secondPanel) {
      fireEvent(secondPanel, new Event("beforematch"));
    }
    expect(secondButton).toHaveAttribute("aria-expanded", "true");
  });

  it("toggles mobile header navigation and closes on Escape", async () => {
    const user = userEvent.setup();
    render(<LandingHeader />);

    const menuButton = screen.getByRole("button", {
      name: "Open navigation menu",
    });
    expect(menuButton).toHaveAttribute("aria-expanded", "false");

    await user.click(menuButton);
    expect(
      screen.getByRole("button", { name: "Close navigation menu" }),
    ).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByRole("navigation", { name: "Mobile" }),
    ).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("navigation", { name: "Mobile" }),
    ).not.toBeInTheDocument();
  });
});
