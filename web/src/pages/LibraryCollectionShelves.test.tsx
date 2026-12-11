/**
 * The Collections page shows each library's collections in the library's
 * shelves, in the order the administrator arranged them, without the personal
 * collections shelf the page lists itself.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";

import type { LibraryTabResponse } from "@/api/types";
import { LibraryCollectionShelves } from "./LibraryCollections";

const response: LibraryTabResponse = {
  library_id: 1,
  groups: [
    {
      id: "g-franchises",
      name: "TV Franchises",
      kind: "regular",
      sort_mode: "manual",
      sort_order: 2,
      collections: [{ id: "c-buffy", title: "Buffyverse", poster_url: "", item_count: 2 }],
    },
    {
      id: "g-mine",
      name: "My Collections",
      kind: "user_collections",
      sort_mode: "manual",
      sort_order: 0,
      collections: [{ id: "c-mine", title: "Mine", poster_url: "", item_count: 1 }],
    },
    {
      id: "g-popular",
      name: "Popular",
      kind: "regular",
      sort_mode: "manual",
      sort_order: 1,
      collections: [{ id: "c-top", title: "Top Rated TV", poster_url: "", item_count: 38 }],
    },
  ],
};

vi.mock("@/hooks/queries/libraryCollections", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/hooks/queries/libraryCollections")>();
  return { ...actual, useLibraryCollections: () => ({ data: response, isLoading: false }) };
});

function show(hideUserCollections: boolean) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>
        <LibraryCollectionShelves
          libraryId={1}
          title="Series"
          hideUserCollections={hideUserCollections}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("LibraryCollectionShelves", () => {
  it("shows the shelves in their arranged order under the library's name", () => {
    show(false);
    const headings = screen.getAllByRole("heading").map((h) => h.textContent);
    expect(headings).toEqual(["Series", "My Collections", "Popular", "TV Franchises"]);
  });

  it("leaves out the personal collections shelf when asked", () => {
    show(true);
    const headings = screen.getAllByRole("heading").map((h) => h.textContent);
    expect(headings).toEqual(["Series", "Popular", "TV Franchises"]);
    expect(screen.queryByText("Mine")).toBeNull();
  });
});
