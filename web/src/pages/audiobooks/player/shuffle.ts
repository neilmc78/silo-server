// Shuffle for music albums, which the audiobook player plays one file per
// track. A shuffled album plays its files in a fixed random order, chosen
// when shuffle is turned on, so next and previous walk that order.

const SHUFFLE_PREF_KEY = "silo.music.shuffle";

/** Whether the profile last left shuffle on. Storage may be unavailable. */
export function readShufflePreference(): boolean {
  try {
    return window.localStorage.getItem(SHUFFLE_PREF_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeShufflePreference(on: boolean): void {
  try {
    window.localStorage.setItem(SHUFFLE_PREF_KEY, on ? "1" : "0");
  } catch {
    // Shuffle still works for this album; it just isn't remembered.
  }
}

/**
 * A random play order of count tracks. A track given as first (the one
 * playing when shuffle was turned on) keeps its place at the start; with
 * none, the order starts anywhere.
 */
export function shuffledOrder(count: number, first = -1, random = Math.random): number[] {
  const rest: number[] = [];
  for (let i = 0; i < count; i++) if (i !== first) rest.push(i);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [rest[i], rest[j]] = [rest[j] as number, rest[i] as number];
  }
  return first >= 0 && first < count ? [first, ...rest] : rest;
}

/** The track after current: in the shuffled order, else the next in the album. */
export function nextTrack(order: number[] | null, current: number, count: number): number | null {
  if (!order) return current + 1 < count ? current + 1 : null;
  const at = order.indexOf(current);
  return at >= 0 && at + 1 < order.length ? (order[at + 1] ?? null) : null;
}

/** The track before current: in the shuffled order, else the previous in the album. */
export function previousTrack(order: number[] | null, current: number): number | null {
  if (!order) return current > 0 ? current - 1 : null;
  const at = order.indexOf(current);
  return at > 0 ? (order[at - 1] ?? null) : null;
}
