import { describe, expect, it, vi } from "vitest";
import type { ItemDetail } from "@/api/types";
import { loadQueuedAlbum } from "./albumQueue";

const details: Record<string, Partial<ItemDetail>> = {
  empty: { content_id: "empty", title: "Empty", versions: [] },
  a: {
    content_id: "a",
    title: "Album A",
    audiobook: { authors: [{ name: "Queen" }] } as unknown as ItemDetail["audiobook"],
    versions: [
      { file_id: 7, file_path: "1.flac", duration: 200, chapters: [] },
    ] as unknown as ItemDetail["versions"],
  },
};

vi.mock("@/hooks/queries/catalogRead", () => ({
  fetchCatalogItemDetail: vi.fn(async (id: string) => {
    if (id === "broken") throw new Error("gone");
    return details[id];
  }),
}));

describe("loadQueuedAlbum", () => {
  it("starts the first playable album and queues the ones after it", async () => {
    const input = await loadQueuedAlbum([
      { contentId: "broken" },
      { contentId: "empty" },
      { contentId: "a", libraryId: 3 },
      { contentId: "b", libraryId: 3 },
    ]);
    expect(input).toMatchObject({
      contentId: "a",
      title: "Album A",
      author: "Queen",
      music: true,
      initialPositionSeconds: 0,
      queue: [{ contentId: "b", libraryId: 3 }],
    });
    expect(input?.files).toHaveLength(1);
  });

  it("returns nothing when no album can play", async () => {
    expect(await loadQueuedAlbum([{ contentId: "empty" }])).toBeNull();
  });
});
