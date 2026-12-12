import { useAvailableUserLibraries } from "@/hooks/queries/libraries";
import { isMusicLibraryType } from "@/lib/music";
import { isAudiobookLibraryType } from "@/pages/libraryPageSearchParams";

/**
 * Whether an audiobook-pipeline item belongs to a music library. The item
 * detail does not name its library, so this reads the library the page was
 * opened from, else assumes music when every audio library the profile can
 * open is a music library. It only reads the cached library list.
 */
export function useIsMusicLibrary(libraryId: number | undefined): boolean {
  const { data: libraries } = useAvailableUserLibraries({ enabled: false });
  if (!libraries) return false;
  if (libraryId !== undefined) {
    return isMusicLibraryType(libraries.find((library) => library.id === libraryId)?.type);
  }
  const audio = libraries.filter((library) => isAudiobookLibraryType(library.type));
  return audio.length > 0 && audio.every((library) => isMusicLibraryType(library.type));
}
