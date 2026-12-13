// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProjectsListClient from "@/components/projects/ProjectsListClient";
import type { Project } from "@/types/project";

const sampleProjects: Project[] = [
  {
    _id: "507f1f77bcf86cd799439011",
    name: "Marketing Site",
    slug: "marketing-site",
    description: "Public landing pages",
    isActive: true,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
  },
  {
    _id: "507f1f77bcf86cd799439012",
    name: "Billing API",
    slug: "billing-api",
    description: "Checkout and webhooks",
    isActive: true,
    createdAt: "2026-12-02T10:00:00.000Z",
    updatedAt: "2026-12-02T10:00:00.000Z",
  },
];

describe("ProjectsListClient", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("filters rendered projects by search term and refreshes pagination via API", async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          data: [sampleProjects[1]],
          pagination: {
            page: 2,
            limit: 12,
            total: 2,
            totalPages: 2,
            hasNextPage: false,
            hasPrevPage: true,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(
      <ProjectsListClient
        initialProjects={sampleProjects}
        initialPagination={{
          page: 1,
          limit: 12,
          total: 2,
          totalPages: 2,
          hasNextPage: true,
          hasPrevPage: false,
        }}
      />,
    );

    expect(screen.getByText("Marketing Site")).toBeInTheDocument();
    expect(screen.getByText("Billing API")).toBeInTheDocument();

    const searchInput = screen.getByLabelText("Search projects");
    await user.type(searchInput, "Marketing");
    expect(screen.getByText("Marketing Site")).toBeInTheDocument();
    expect(screen.queryByText("Billing API")).not.toBeInTheDocument();

    await user.clear(searchInput);
    const nextButton = screen.getByRole("button", { name: /Next/i });
    await user.click(nextButton);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining("/api/projects?page=2&limit=12"),
        { cache: "no-store" },
      );
    });
  });
});
