import { isMusicLibraryType, MUSIC_LABELS } from "@/lib/music";
import { isAudiobookLibraryType } from "@/pages/libraryPageSearchParams";

// The audiobook media scope covers audiobook and music libraries alike: an
// album is an audiobook item on the server. The search page narrows it to one
// kind of library with the library filter, named in the URL as type=music or
// type=books; type=audiobook keeps the viewer's default kind.

export type AudioKind = "all" | "music" | "books";

export interface AudioLibraries {
  music: number[];
  books: number[];
  /** Every library that holds neither. */
  others: number[];
}

export function audioLibraries(
  libraries: { id: number; type: string }[] | undefined,
): AudioLibraries {
  const out: AudioLibraries = { music: [], books: [], others: [] };
  for (const library of libraries ?? []) {
    if (isMusicLibraryType(library.type)) out.music.push(library.id);
    else if (isAudiobookLibraryType(library.type)) out.books.push(library.id);
    else out.others.push(library.id);
  }
  return out;
}

/** The kind a URL's type names, or undefined for type=audiobook and the rest. */
export function audioKindFromType(type: string | null | undefined): AudioKind | undefined {
  return type === "music" ? "music" : type === "books" ? "books" : undefined;
}

/** The URL type for a kind. "all" is type=audiobook, the default kind of a mixed set. */
export function typeForAudioKind(kind: AudioKind): string {
  return kind === "music" ? "music" : kind === "books" ? "books" : "audiobook";
}

/** Music alone when every audio library is music; otherwise every audio library. */
export function defaultAudioKind(libraries: AudioLibraries): AudioKind {
  return libraries.music.length > 0 && libraries.books.length === 0 ? "music" : "all";
}

/**
 * The libraries a kind searches, or undefined for no library filter. Books
 * without an audiobook library search the other libraries, which hold no
 * audiobook items, so the search finds nothing rather than finding music.
 */
export function audioKindLibraryIds(
  kind: AudioKind,
  libraries: AudioLibraries,
): number[] | undefined {
  if (libraries.music.length === 0) return undefined;
  if (kind === "music") return libraries.music;
  if (kind === "books") {
    if (libraries.books.length > 0) return libraries.books;
    return libraries.others.length > 0 ? libraries.others : undefined;
  }
  return undefined;
}

export interface AudioOption {
  value: string;
  label: string;
  kind: AudioKind;
}

/**
 * The type picker's audio entries for a viewer with music: Music and
 * Audiobooks, and both together when there are libraries of each kind. A
 * viewer without music keeps the plain Audiobooks entry (null).
 */
export function audioOptions(
  libraries: AudioLibraries,
  audiobooksLabel: string,
): AudioOption[] | null {
  if (libraries.music.length === 0) return null;
  const options: AudioOption[] = [];
  if (libraries.books.length > 0) {
    options.push({ value: "audio:all", label: MUSIC_LABELS.audiobooksAndMusic, kind: "all" });
  }
  options.push({ value: "audio:books", label: audiobooksLabel, kind: "books" });
  options.push({ value: "audio:music", label: MUSIC_LABELS.music, kind: "music" });
  return options;
}
