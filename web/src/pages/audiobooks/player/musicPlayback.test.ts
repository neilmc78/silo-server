import { describe, expect, it, vi } from "vitest";
import { playbackTimeline } from "./musicPlayback";
import type { AudiobookPlayback } from "./useAudiobookPlayback";

function playback(currentTime: number): AudiobookPlayback {
  const chapters = [
    { index: 0, title: "One", start_seconds: 0, end_seconds: 200, source: "embedded" },
    { index: 1, title: "Two", start_seconds: 200, end_seconds: 500, source: "embedded" },
  ];
  return {
    currentTime,
    duration: 500,
    buffered: null,
    chapters,
    currentChapter: currentTime < 200 ? chapters[0] : chapters[1],
    seekTo: vi.fn(),
  } as unknown as AudiobookPlayback;
}

describe("playbackTimeline", () => {
  it("covers the whole book outside music", () => {
    const p = playback(250);
    const timeline = playbackTimeline(p, false);
    expect(timeline).toMatchObject({ currentTime: 250, duration: 500, chapters: p.chapters });
  });

  it("covers only the playing track of an album", () => {
    const p = playback(250);
    const timeline = playbackTimeline(p, true);
    expect(timeline).toMatchObject({ currentTime: 50, duration: 300, chapters: undefined });
    timeline.seekTo(100);
    expect(p.seekTo).toHaveBeenCalledWith(300);
    timeline.seekTo(9999);
    expect(p.seekTo).toHaveBeenLastCalledWith(500);
  });
});
