import { useEffect, useRef, useState } from "react";
import type { AudiobookFile } from "@/lib/audiobooks/types";
import { useAudiobookKeyboardShortcuts } from "./useAudiobookKeyboardShortcuts";
import { useAudiobookPlayback } from "./useAudiobookPlayback";
import { useAudiobookPrefs } from "./useAudiobookPrefs";
import { MiniBar } from "./MiniBar";
import { MusicPlaybackContext } from "./musicPlayback";
import { NowListening } from "./NowListening";

export interface AudiobookPlayerStatus {
  contentId: string;
  playing: boolean;
  currentTime: number;
  duration: number;
  hasFile: boolean;
}

export interface AudiobookPlayerControls {
  togglePlay: () => void;
}

export interface AudiobookPlayerProps {
  contentId: string;
  title: string;
  author?: string;
  narrator?: string;
  posterUrl?: string;
  posterThumbhash?: string;
  files: AudiobookFile[];
  initialPositionSeconds?: number;
  autoPlay?: boolean;
  /** A music album: tracks instead of chapters (musicPlayback.ts). */
  music?: boolean;
  /** Shuffle is on. */
  shuffle?: boolean;
  /** Start the album on a random track, as its Shuffle button does. */
  startShuffled?: boolean;
  onShuffleChange?: (on: boolean) => void;
  onClose?: () => void;
  /** The last track ended (a queued album follows, albumQueue.ts). */
  onFinished?: () => void;
  onPlaybackStateChange?: (status: AudiobookPlayerStatus) => void;
  onControlsChange?: (controls: AudiobookPlayerControls | null) => void;
}

export default function AudiobookPlayer({
  contentId,
  title,
  author,
  narrator,
  posterUrl,
  posterThumbhash,
  files,
  initialPositionSeconds = 0,
  autoPlay = true,
  music = false,
  shuffle = false,
  startShuffled = false,
  onShuffleChange,
  onClose,
  onFinished,
  onPlaybackStateChange,
  onControlsChange,
}: AudiobookPlayerProps) {
  const prefs = useAudiobookPrefs();
  const playback = useAudiobookPlayback({
    contentId,
    files,
    initialPositionSeconds,
    autoPlay,
    smartRewindEnabled: prefs.smartRewind && !music,
    onStopRequested: onClose,
    music,
    shuffle,
    startShuffled,
    onShuffleChange,
    onFinished,
  });
  const [mode, setMode] = useState<"mini" | "now-listening">("mini");
  // The mini bar unmounts while Now Listening is open, so once the view has
  // been opened the remounted bar takes focus back on its expand tile.
  const [hasExpanded, setHasExpanded] = useState(false);
  if (mode === "now-listening" && !hasExpanded) setHasExpanded(true);

  useAudiobookKeyboardShortcuts({
    playback,
    prefs,
    expanded: mode === "now-listening",
    onToggleExpanded: () => setMode((m) => (m === "mini" ? "now-listening" : "mini")),
    onCollapse: () => setMode("mini"),
  });

  const lastPlaybackStateEmitRef = useRef<{
    emittedAt: number;
    duration: number;
    hasFile: boolean;
    playing: boolean;
  } | null>(null);
  const playbackStateTimerRef = useRef<number | null>(null);

  useEffect(() => {
    onControlsChange?.({ togglePlay: playback.togglePlay });
    return () => onControlsChange?.(null);
  }, [onControlsChange, playback.togglePlay]);

  useEffect(() => {
    return () => {
      if (playbackStateTimerRef.current != null) {
        window.clearTimeout(playbackStateTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!onPlaybackStateChange) {
      return;
    }

    const status: AudiobookPlayerStatus = {
      contentId,
      playing: playback.playing,
      currentTime: playback.currentTime,
      duration: playback.duration,
      hasFile: playback.hasFile,
    };
    const last = lastPlaybackStateEmitRef.current;
    const statusChanged =
      !last ||
      last.playing !== status.playing ||
      last.duration !== status.duration ||
      last.hasFile !== status.hasFile;
    const now = Date.now();

    const emit = () => {
      lastPlaybackStateEmitRef.current = {
        emittedAt: Date.now(),
        duration: status.duration,
        hasFile: status.hasFile,
        playing: status.playing,
      };
      onPlaybackStateChange(status);
    };

    if (!last || statusChanged || now - last.emittedAt >= 1000) {
      if (playbackStateTimerRef.current != null) {
        window.clearTimeout(playbackStateTimerRef.current);
        playbackStateTimerRef.current = null;
      }
      emit();
      return;
    }

    if (playbackStateTimerRef.current == null) {
      playbackStateTimerRef.current = window.setTimeout(
        () => {
          playbackStateTimerRef.current = null;
          emit();
        },
        Math.max(0, 1000 - (now - last.emittedAt)),
      );
    }
  }, [
    contentId,
    onPlaybackStateChange,
    playback.currentTime,
    playback.duration,
    playback.hasFile,
    playback.playing,
  ]);

  return (
    <MusicPlaybackContext.Provider value={music}>
      {playback.hasFile && (
        <audio
          ref={playback.audioRef}
          src={playback.streamUrl}
          preload="metadata"
          style={{ display: "none" }}
        />
      )}
      {mode === "mini" ? (
        <MiniBar
          contentId={contentId}
          title={title}
          posterUrl={posterUrl}
          playback={playback}
          prefs={prefs}
          onClose={onClose}
          onExpand={() => setMode("now-listening")}
          autoFocusExpand={hasExpanded}
        />
      ) : (
        <NowListening
          contentId={contentId}
          title={title}
          author={author}
          narrator={narrator}
          posterUrl={posterUrl ?? ""}
          posterThumbhash={posterThumbhash}
          playback={playback}
          prefs={prefs}
          onCollapse={() => setMode("mini")}
        />
      )}
    </MusicPlaybackContext.Provider>
  );
}
