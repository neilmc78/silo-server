// Music libraries run the audiobook pipeline on the server: an album is an
// audiobook item, its artists are its authors, and each track is one chapter.
// These helpers give the shared audiobook screens their music wording.
//
// The labels are English for now: this fork keeps them out of the generated
// locale catalogs, which upstream rewrites on every sync.

export function isMusicLibraryType(libraryType: string | undefined | null): boolean {
  return (libraryType ?? "").trim().toLowerCase() === "music";
}

export const MUSIC_LABELS = {
  music: "Music",
  audiobooksAndMusic: "Audiobooks & music",
  album: "Album",
  albums: "Albums",
  artists: "Artists",
  tracks: "Tracks",
  featuring: "Featuring",
  play: "Play",
  shuffle: "Shuffle",
  shuffleOn: "Shuffle on",
  shuffleOff: "Shuffle off",
  trackPosition: (index: number, total: number) => `Track ${index} of ${total}`,
  albumCount: (count: number) => (count === 1 ? "1 album" : `${count} albums`),
  albumsToRequest: "Albums to request",
  albumSearchFailed: "Couldn't search for albums.",
  request: "Request",
  requesting: "Requesting…",
  inLibrary: "In library",
  noMusicServer: "Album requests aren't set up",
} as const;

/**
 * Rewords an English audiobook string for music: authors become artists and
 * books become albums. Other languages pass through unchanged.
 */
export function musicWording(text: string): string {
  return text
    .replace(/\bAuthors\b/g, "Artists")
    .replace(/\bauthors\b/g, "artists")
    .replace(/\bAuthor\b/g, "Artist")
    .replace(/\bauthor\b/g, "artist")
    .replace(/\bBooks\b/g, "Albums")
    .replace(/\bbooks\b/g, "albums")
    .replace(/\bBook\b/g, "Album")
    .replace(/\bbook\b/g, "album");
}

/** Wraps a translate function so its English output reads as music. */
export function withMusicWording<T extends (...args: never[]) => string>(
  t: T,
  music: boolean,
  reword: (text: string) => string = musicWording,
): T {
  if (!music) return t;
  // Rich-text messages come back as elements, which are left as they are.
  return ((...args: Parameters<T>) => {
    const out: unknown = t(...args);
    return typeof out === "string" ? reword(out) : out;
  }) as T;
}

/** Rewords chapter text as track text, for an album's track list. */
export function trackWording(text: string): string {
  return musicWording(text)
    .replace(/\bChapters\b/g, "Tracks")
    .replace(/\bchapters\b/g, "tracks")
    .replace(/\bChapter\b/g, "Track")
    .replace(/\bchapter\b/g, "track");
}

/**
 * A home or library row title for a music library: its default rows are the
 * audiobook ones, so "Recently Added Audiobooks" reads "Recently Added Albums".
 */
export function musicSectionTitle(text: string): string {
  return musicWording(text.replace(/\bAudiobooks\b/g, "Albums").replace(/\bAudiobook\b/g, "Album"));
}

/** An item's type label, naming a music library's albums as albums. */
export function musicItemTypeLabel(label: string, type: string, music: boolean): string {
  return music && type === "audiobook" ? MUSIC_LABELS.album : label;
}

/** The folders holding an album's tracks: one for an album folder. */
export function albumFolders(paths: (string | undefined)[]): string[] {
  const folders = new Set<string>();
  for (const path of paths) {
    if (!path) continue;
    const cut = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
    folders.add(cut > 0 ? path.slice(0, cut) : path);
  }
  return [...folders];
}
