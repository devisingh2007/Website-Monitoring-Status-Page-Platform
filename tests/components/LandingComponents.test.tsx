// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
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

  it("switches interactive workspace preview tabs, range filters, and status maintenance preview", async () => {
    const user = userEvent.setup();
    render(<LandingPreview />);

    expect(screen.getByText("1,152")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "30d" }));
    expect(screen.getByText("99.91%")).toBeInTheDocument();
    expect(screen.getByText("34,560")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Incidents" }));
    expect(screen.getByText("Public API Gateway is down")).toBeInTheDocument();
    expect(screen.getByText("Incident Timeline Updates")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Public Status" }));
    expect(screen.getByText("All Systems Operational")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Simulate Maintenance" }),
    );
    expect(
      screen.getByText("Scheduled Maintenance Underway"),
    ).toBeInTheDocument();
  });

  it("toggles FAQ accordion items with proper aria-expanded state", async () => {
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

    await user.click(secondButton);
    expect(firstButton).toHaveAttribute("aria-expanded", "false");
    expect(secondButton).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(FAQ_ITEMS[1].answer)).toBeVisible();

    await user.click(secondButton);
    expect(secondButton).toHaveAttribute("aria-expanded", "false");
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
      screen.getByRole("navigation", { name: "Mobile navigation" }),
    ).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("navigation", { name: "Mobile navigation" }),
    ).not.toBeInTheDocument();
  });
});
