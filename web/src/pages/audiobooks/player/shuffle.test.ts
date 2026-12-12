import { describe, expect, it } from "vitest";
import { nextTrack, previousTrack, shuffledOrder } from "./shuffle";

describe("shuffle", () => {
  it("plays every track once, starting with the playing one", () => {
    const order = shuffledOrder(10, 4);
    expect(order[0]).toBe(4);
    expect([...order].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it("walks the shuffled order, and the album order without one", () => {
    const order = [2, 0, 3, 1];
    expect(nextTrack(order, 2, 4)).toBe(0);
    expect(nextTrack(order, 1, 4)).toBeNull();
    expect(previousTrack(order, 3)).toBe(0);
    expect(previousTrack(order, 2)).toBeNull();
    expect(nextTrack(null, 1, 4)).toBe(2);
    expect(nextTrack(null, 3, 4)).toBeNull();
    expect(previousTrack(null, 0)).toBeNull();
  });
});
