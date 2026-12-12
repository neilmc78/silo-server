import { describe, expect, it } from "vitest";
import { isMusicLibraryType, musicWording, trackWording } from "./music";

describe("music wording", () => {
  it("reads audiobook text as music text", () => {
    expect(musicWording("12 books · Search authors…")).toBe("12 albums · Search artists…");
    expect(trackWording("Chapters")).toBe("Tracks");
    expect(trackWording("Notebook")).toBe("Notebook");
  });

  it("recognises music libraries", () => {
    expect(isMusicLibraryType(" Music ")).toBe(true);
    expect(isMusicLibraryType("audiobooks")).toBe(false);
  });
});
