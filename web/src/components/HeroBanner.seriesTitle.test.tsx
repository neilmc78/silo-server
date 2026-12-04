/**
 * An episode slide leads with its series' name and shows the episode's own
 * title on the line below; a movie keeps its title as the heading.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import type { SectionItem } from "@/api/types";
import HeroBanner from "./HeroBanner";

function item(overrides: Partial<SectionItem>): SectionItem {
  return {
    content_id: "movie:one",
    type: "movie",
    title: "One",
    year: 2020,
    genres: [],
    status: "matched",
    rating_imdb: null,
    overview: "",
    poster_url: "",
    poster_thumbhash: "",
    backdrop_url: "",
    backdrop_thumbhash: "",
    logo_url: "",
    ...overrides,
  };
}

function show(slide: SectionItem) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>
        <HeroBanner items={[slide]} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("HeroBanner titles", () => {
  it("leads an episode with its series' name", () => {
    show(
      item({
        content_id: "episode:hades",
        type: "episode",
        title: "Hades",
        series_title: "Blade Runner 2099",
        season_number: 1,
        episode_number: 1,
      }),
    );
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Blade Runner 2099");
    const subtitle = screen.getAllByText("Hades").find((el) => !el.closest('[aria-live="polite"]'));
    expect(subtitle?.tagName).toBe("P");
  });

  it("keeps a movie's title as the heading", () => {
    show(item({ title: "Arrival" }));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Arrival");
  });
});
