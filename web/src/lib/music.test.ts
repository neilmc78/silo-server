import { describe, expect, it } from "vitest";
import { isMusicLibraryType, musicWording, trackWording, withMusicWording } from "./music";

describe("music wording", () => {
  it("reads audiobook text as music text", () => {
    expect(musicWording("12 books · Search authors…")).toBe("12 albums · Search artists…");
    expect(trackWording("Chapters")).toBe("Tracks");
    expect(trackWording("Notebook")).toBe("Notebook");
  });

  it("leaves rich-text elements alone", () => {
    const element = { type: "span" };
    const t = withMusicWording((() => element) as unknown as (key: string) => string, true);
    expect(t("any")).toBe(element);
  });

  it("recognises music libraries", () => {
    expect(isMusicLibraryType(" Music ")).toBe(true);
    expect(isMusicLibraryType("audiobooks")).toBe(false);
  });
});
