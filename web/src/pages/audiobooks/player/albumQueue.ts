import type { ItemDetail } from "@/api/types";
import { fetchCatalogItemDetail } from "@/hooks/queries/catalogRead";
import { joinList } from "@/lib/appLocale";
import { audiobookFilesFromVersions } from "@/lib/audiobooks/files";
import type { AudiobookPlaybackStartInput } from "./audiobookPlaybackContext";

/**
 * An album waiting in the player's queue. A music collection plays its
 * albums one after another: when one ends, the player loads the next.
 */
export interface QueuedAlbum {
  contentId: string;
  libraryId?: number;
}

function names(people: Array<{ name?: string }> | undefined): string | undefined {
  const list = (people ?? []).map((person) => person.name?.trim()).filter((n): n is string => !!n);
  return list.length > 0 ? joinList(list) : undefined;
}

/** What starting an album needs, from its detail. Null when it has no tracks. */
export function albumStartInput(
  item: ItemDetail,
  queue: QueuedAlbum[],
): AudiobookPlaybackStartInput | null {
  const files = audiobookFilesFromVersions(item.versions);
  if (files.length === 0) return null;
  return {
    contentId: item.content_id,
    title: item.title,
    author: names(item.audiobook?.authors),
    narrator: names(item.audiobook?.narrators),
    posterUrl: item.poster_url,
    posterThumbhash: item.poster_thumbhash,
    files,
    // A queued album plays from its start; shuffle, when on, picks its first track.
    initialPositionSeconds: 0,
    autoPlay: true,
    music: true,
    queue,
  };
}

/**
 * Loads the first playable album of a queue and returns how to start it,
 * with the albums after it as its queue. Albums without tracks, or that fail
 * to load, are skipped. Null when none of them can play.
 */
export async function loadQueuedAlbum(
  queue: QueuedAlbum[],
): Promise<AudiobookPlaybackStartInput | null> {
  for (let i = 0; i < queue.length; i++) {
    const entry = queue[i];
    if (!entry) continue;
    try {
      const item = await fetchCatalogItemDetail(entry.contentId, entry.libraryId);
      const input = albumStartInput(item, queue.slice(i + 1));
      if (input) return input;
    } catch {
      // Skip an album that can't be read; the rest of the queue still plays.
    }
  }
  return null;
}
