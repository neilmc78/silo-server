/**
 * A requested film that is still on its way reads "Coming soon" and a series
 * "Upcoming"; a request of unknown type keeps Silo's own label.
 */
import { describe, expect, it } from "vitest";

import { t } from "@/i18n";
import { formatRequestDisplayState, MOVIE_COMING_SOON, processingLabel } from "./mediaRequests";

describe("processing label", () => {
  it("calls a processing film coming soon", () => {
    expect(processingLabel("movie")).toBe(MOVIE_COMING_SOON);
    expect(formatRequestDisplayState("processing", "movie")).toBe("Coming soon");
  });

  it("calls a processing series upcoming", () => {
    expect(formatRequestDisplayState("processing", "series")).toBe("Upcoming");
  });

  it("keeps Silo's label for an unknown type", () => {
    expect(formatRequestDisplayState("processing")).toBe(t("web.requests.status.processing"));
  });

  it("leaves other states alone for a film", () => {
    expect(formatRequestDisplayState("available", "movie")).toBe(
      t("web.requests.status.available"),
    );
  });
});
