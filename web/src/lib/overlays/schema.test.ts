import { describe, expect, it } from "vitest";

import {
  buildDefaultPrefs,
  layoutPrefsFor,
  moveInStack,
  orderedOverlaysForPosition,
  overlayPrefsForServer,
  parseOverlayPrefs,
  serializeOverlayPrefs,
  withLayoutEdit,
} from "./schema";

const ref = (pair: string) => `${pair.repeat(32)}.webp`;

describe("parseOverlayPrefs", () => {
  it("keeps the style and images it accepts and drops the rest", () => {
    const prefs = parseOverlayPrefs({
      version: 2,
      preset: "plate",
      // Written by an earlier build of this revision; the corner is no longer a choice.
      watchStatus: "watched",
      style: {
        size: 1.5,
        shape: "blob",
        background: "#000000b3",
        textColor: "red",
        borderWidth: 9,
      },
      order: [],
      items: {
        resolution: {
          enabled: true,
          position: "left-edge",
          image: "not-a-ref",
          valueImages: { "2160p": ref("ab"), "": ref("cd"), "1080p": "nope" },
        },
      },
    });
    expect(prefs.preset).toBe("plate");
    expect(prefs).not.toHaveProperty("watchStatus");
    expect(prefs.style).toEqual({ size: 1.5, background: "#000000b3" });
    expect(prefs.items.resolution).toMatchObject({
      position: "left-edge",
      valueImages: { "2160p": ref("ab") },
    });
    expect(prefs.items.resolution.image).toBeUndefined();
  });
});

describe("overlayPrefsForServer", () => {
  const prefs = parseOverlayPrefs({
    version: 2,
    preset: "band",
    style: { size: 1.2 },
    order: [],
    items: {
      rating_imdb: { enabled: true, position: "left-edge", image: ref("ab") },
      show_status: { enabled: true, position: "right-edge" },
    },
  });

  it("hands a server below settings revision 25 only what it accepts", () => {
    const storable = overlayPrefsForServer(prefs, { manifestRevision: 24, storedIds: new Set() });
    expect(storable.preset).toBe("classic");
    expect(storable).not.toHaveProperty("style");
    expect(storable.items.rating_imdb).toEqual({ enabled: true, position: "top-left" });
    expect(storable.items.show_status.position).toBe("top-right");
  });

  it("drops the revision 29 availability badge for a server at revision 28", () => {
    const withAvailability = {
      ...prefs,
      items: {
        ...prefs.items,
        availability: { enabled: true, position: "top-left" as const },
      },
    };
    const at28 = overlayPrefsForServer(withAvailability, {
      manifestRevision: 28,
      storedIds: new Set(),
    });
    expect(at28.items).not.toHaveProperty("availability");
    expect(
      overlayPrefsForServer(withAvailability, { manifestRevision: 29, storedIds: new Set() }),
    ).toEqual(withAvailability);
  });
});

describe("series layout", () => {
  it("round-trips a series layout and its colour-by-status flag", () => {
    const stored = {
      version: 2,
      preset: "classic",
      order: [],
      items: { resolution: { enabled: true, position: "top-left" } },
      series: {
        order: ["show_status"],
        items: {
          resolution: { enabled: false, position: "top-left" },
          show_status: { enabled: true, position: "bottom-center", dynamicColor: true },
        },
      },
    };
    const prefs = parseOverlayPrefs(stored);
    expect(prefs.series?.items.show_status).toEqual({
      enabled: true,
      position: "bottom-center",
      dynamicColor: true,
    });
    expect(parseOverlayPrefs(JSON.parse(serializeOverlayPrefs(prefs)))).toEqual(prefs);
    expect(layoutPrefsFor(prefs, "series").items.resolution.enabled).toBe(false);
    expect(layoutPrefsFor(prefs, "movie").items.resolution.enabled).toBe(true);
  });

  it("writes an edit to the layout being edited and the look to both", () => {
    const base = buildDefaultPrefs();
    const prefs = { ...base, series: { order: [], items: { ...base.items } } };
    const view = layoutPrefsFor(prefs, "series");
    const edited = withLayoutEdit(prefs, "series", {
      ...view,
      preset: "pill",
      items: { ...view.items, year: { enabled: true, position: "top-left" } },
    });
    expect(edited.preset).toBe("pill");
    expect(edited.series?.items.year.enabled).toBe(true);
    expect(edited.items.year.enabled).toBe(base.items.year.enabled);
  });
});

describe("moveInStack", () => {
  it("swaps a badge with its neighbour in the same place only", () => {
    const prefs = buildDefaultPrefs(); // resolution, hdr and audio share top-left
    const ids = () => orderedOverlaysForPosition(prefs, "top-left").map((def) => def.id);
    const before = ids();
    prefs.order = moveInStack(prefs, before[1]!, -1);
    expect(ids()).toEqual([before[1], before[0], ...before.slice(2)]);
  });
});
