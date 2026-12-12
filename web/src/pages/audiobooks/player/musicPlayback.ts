import { createContext, useContext, useMemo } from "react";
import { useT, type Translate } from "@/i18n";
import { trackWording, withMusicWording } from "@/lib/music";
import type { AudiobookPlayback } from "./useAudiobookPlayback";

/**
 * True while the audiobook player plays a music album (lib/music.ts). The
 * player then reads chapters as tracks, and its timeline covers the playing
 * track rather than the whole album.
 */
export const MusicPlaybackContext = createContext(false);

export function useMusicPlayback(): boolean {
  return useContext(MusicPlaybackContext);
}

/** The translate function, with chapter and book wording read as music while an album plays. */
export function usePlayerT(): Translate {
  const music = useMusicPlayback();
  const t = useT();
  return useMemo(() => withMusicWording(t, music, trackWording), [t, music]);
}

/** What the timeline shows: the whole book, or the playing track of an album. */
export interface PlaybackTimeline {
  currentTime: number;
  duration: number;
  buffered: TimeRanges | null;
  /** Chapter segments drawn on the timeline; none for a single track. */
  chapters: AudiobookPlayback["chapters"] | undefined;
  /** Seeks to a position on this timeline. */
  seekTo: (seconds: number) => void;
}

/**
 * The timeline for playback: the whole book, or for an album the playing
 * track alone, from 0 to the track's length. An album's playlist can run to
 * hundreds of tracks, and a timeline across all of them would be useless to
 * scrub and meaningless once tracks play out of order.
 */
export function playbackTimeline(playback: AudiobookPlayback, music: boolean): PlaybackTimeline {
  const track = music ? playback.currentChapter : null;
  if (!track) {
    return {
      currentTime: playback.currentTime,
      duration: playback.duration,
      buffered: playback.buffered,
      chapters: playback.chapters,
      seekTo: playback.seekTo,
    };
  }
  const start = track.start_seconds;
  const length = Math.max(0, track.end_seconds - start);
  return {
    currentTime: Math.min(length, Math.max(0, playback.currentTime - start)),
    duration: length,
    buffered: null,
    chapters: undefined,
    seekTo: (seconds) => playback.seekTo(start + Math.min(length, Math.max(0, seconds))),
  };
}
