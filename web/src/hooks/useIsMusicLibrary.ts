import { useAvailableUserLibraries } from "@/hooks/queries/libraries";
import { isMusicLibraryType, MUSIC_LABELS } from "@/lib/music";
import { isAudiobookLibraryType } from "@/pages/libraryPageSearchParams";

/**
 * Whether an audiobook-pipeline item belongs to a music library. The item
 * detail does not name its library, so this reads the library the page was
 * opened from, else assumes music when every audio library the profile can
 * open is a music library. It only reads the cached library list.
 */
export function useIsMusicLibrary(libraryId: number | undefined, load = false): boolean {
  return isMusicLibraryIn(useMusicLibraryList(load), libraryId);
}

/**
 * The profile's library list, read from the cache, or loaded when load is
 * set (admin pages open without it).
 */
export function useMusicLibraryList(load = false) {
  const { data } = useAvailableUserLibraries({ enabled: load, includeHidden: load });
  return data;
}

/** Whether libraryId names a music library in libraries (see useIsMusicLibrary). */
export function isMusicLibraryIn(
  libraries: { id: number; type: string }[] | undefined,
  libraryId: number | undefined,
): boolean {
  if (!libraries) return false;
  if (libraryId !== undefined) {
    return isMusicLibraryType(libraries.find((library) => library.id === libraryId)?.type);
  }
  const audio = libraries.filter((library) => isAudiobookLibraryType(library.type));
  return audio.length > 0 && audio.every((library) => isMusicLibraryType(library.type));
}

/**
 * The audio scope covers audiobook and music libraries alike. It reads Music
 * when every audio library the viewer can open is music, and names both when
 * there are some of each; otherwise the translated Audiobooks label stays.
 */
export function useAudioScopeLabel(): string | null {
  const libraries = useMusicLibraryList(true);
  const audio = (libraries ?? []).filter((library) => isAudiobookLibraryType(library.type));
  const music = audio.filter((library) => isMusicLibraryType(library.type)).length;
  if (music === 0) return null;
  return music === audio.length ? MUSIC_LABELS.music : MUSIC_LABELS.audiobooksAndMusic;
}
