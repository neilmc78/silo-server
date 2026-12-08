/**
 * A requested film that is still on its way reads "Coming soon"; a series
 * keeps Silo's own label.
 */
import { describe, expect, it } from "vitest";

import { t } from "@/i18n";
import { formatRequestDisplayState, MOVIE_COMING_SOON, processingLabel } from "./mediaRequests";

describe("processing label", () => {
  it("calls a processing film coming soon", () => {
    expect(processingLabel("movie")).toBe(MOVIE_COMING_SOON);
    expect(formatRequestDisplayState("processing", "movie")).toBe("Coming soon");
  });

  it("keeps Silo's label for a series or an unknown type", () => {
    const processing = t("web.requests.status.processing");
    expect(formatRequestDisplayState("processing", "series")).toBe(processing);
    expect(formatRequestDisplayState("processing")).toBe(processing);
  });

  it("leaves other states alone for a film", () => {
    expect(formatRequestDisplayState("available", "movie")).toBe(
      t("web.requests.status.available"),
    );
  });
});
