import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";

import type { UserLibrary } from "@/api/types";
import { useAvailableUserLibraries } from "@/hooks/queries/libraries";
import { libraryKeys } from "@/hooks/queries/keys";
import { useOptionalAuth } from "@/hooks/useAuth";
import { isMusicLibraryType, MUSIC_LABELS } from "@/lib/music";
import { isAudiobookLibraryType } from "@/pages/libraryPageSearchParams";

/**
 * Whether an audiobook-pipeline item belongs to a music library. The item
 * detail does not name its library, so this reads the library the page was
 * opened from, else assumes music when every audio library the profile can
 * open is a music library. It only reads the cached library list, so a page
 * can ask without a signed-in profile; it then answers false.
 */
export function useIsMusicLibrary(libraryId: number | undefined): boolean {
  return isMusicLibraryIn(useCachedUserLibraries(), libraryId);
}

/** The profile's library list, loaded if it is not cached (admin pages open without it). */
export function useMusicLibraryList(): UserLibrary[] | undefined {
  return useAvailableUserLibraries({ includeHidden: true }).data;
}

/**
 * The profile's library list as any page has already loaded it, with or
 * without hidden libraries, followed as the cache changes. It never fetches.
 */
function useCachedUserLibraries(): UserLibrary[] | undefined {
  const client = useQueryClient();
  const profileId = useOptionalAuth()?.profile?.id;
  const subscribe = useCallback(
    (onChange: () => void) => client.getQueryCache().subscribe(onChange),
    [client],
  );
  const read = useCallback(
    () =>
      client
        .getQueriesData<UserLibrary[]>({ queryKey: libraryKeys.user(profileId) })
        .find(([, data]) => data !== undefined)?.[1],
    [client, profileId],
  );
  return useSyncExternalStore(subscribe, read, read);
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
  const libraries = useMusicLibraryList();
  const audio = (libraries ?? []).filter((library) => isAudiobookLibraryType(library.type));
  const music = audio.filter((library) => isMusicLibraryType(library.type)).length;
  if (music === 0) return null;
  return music === audio.length ? MUSIC_LABELS.music : MUSIC_LABELS.audiobooksAndMusic;
}
