import { useState } from "react";
import { Disc3 } from "lucide-react";
import type { RequestAlbum } from "@/api/v2/requests";
import { Button } from "@/components/ui/button";
import { RequestStatusBadge } from "@/components/RequestStatusBadge";
import ViewTransitionLink from "@/components/ViewTransitionLink";
import { useCanRequest } from "@/hooks/useCanRequest";
import {
  useCreateMediaRequest,
  useRequestAlbumSearch,
  useRequestFeatureStatus,
} from "@/hooks/queries/useRequests";
import { albumCoverURL, formatRequestReason, requestDisplayState } from "@/lib/mediaRequests";
import type { MediaRequestStatus, RequestUserState } from "@/api/types";
import { isMusicLibraryType, MUSIC_LABELS } from "@/lib/music";
import { useMusicLibraryList } from "@/hooks/useIsMusicLibrary";
import { cn } from "@/lib/utils";

const ALBUM_LIMIT = 36;

/**
 * Albums the music metadata sources find for a search, to request from the
 * download server that takes music (Lidarr). Shown in the audio and All search
 * scopes while the viewer has a music library or the server takes albums.
 */
export function AlbumRequestSection({ query }: { query: string }) {
  const { discoveryEnabled } = useCanRequest();
  const status = useRequestFeatureStatus();
  const libraries = useMusicLibraryList(true);
  const hasMusicLibrary = (libraries ?? []).some((library) => isMusicLibraryType(library.type));
  // Albums are found whenever there is music to add to; the server marks them
  // requestable only while a download server takes albums.
  const enabled = discoveryEnabled && (hasMusicLibrary || Boolean(status.data?.music_requests));
  const search = useRequestAlbumSearch(query, { enabled });
  if (!enabled) return null;
  if (search.isError) {
    return (
      <section aria-label={MUSIC_LABELS.albumsToRequest} className="space-y-3">
        <h2 className="text-lg font-semibold">{MUSIC_LABELS.albumsToRequest}</h2>
        <p className="text-muted-foreground text-sm">{MUSIC_LABELS.albumSearchFailed}</p>
      </section>
    );
  }
  // Albums the library already has show among the library results instead.
  const albums = (search.data ?? [])
    .filter((album) => album.availability !== "available")
    .slice(0, ALBUM_LIMIT);
  if (albums.length === 0) return null;
  return (
    <section aria-label={MUSIC_LABELS.albumsToRequest} className="space-y-3">
      <h2 className="text-lg font-semibold">{MUSIC_LABELS.albumsToRequest}</h2>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
        {albums.map((album) => (
          <AlbumCard key={album.mbid} album={album} />
        ))}
      </div>
    </section>
  );
}

function AlbumCard({ album }: { album: RequestAlbum }) {
  const create = useCreateMediaRequest();
  const [coverFailed, setCoverFailed] = useState(false);
  const cover = album.image_url || albumCoverURL(album.mbid);
  const available = album.availability === "available";
  const state = album.request.status
    ? requestDisplayState(
        album.request.status as MediaRequestStatus,
        undefined,
        album.request.state as RequestUserState | undefined,
      )
    : undefined;
  const meta = [album.year, album.overview].filter(Boolean).join(" · ");

  const artwork = (
    <div
      className={cn(
        "bg-muted relative aspect-square w-full overflow-hidden rounded-xl",
        !available && !album.request.requestable && !state && "opacity-70",
      )}
    >
      {cover && !coverFailed ? (
        <img
          src={cover}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover"
          onError={() => setCoverFailed(true)}
        />
      ) : (
        <div className="text-muted-foreground flex h-full items-center justify-center">
          <Disc3 className="size-10" aria-hidden />
        </div>
      )}
      {state ? (
        <div className="pointer-events-none absolute inset-x-2 top-2 flex items-center">
          <RequestStatusBadge state={state} overlay />
        </div>
      ) : null}
    </div>
  );

  let action = null;
  if (available && album.library_content_id) {
    action = (
      <Button asChild variant="secondary" size="sm" className="w-full">
        <ViewTransitionLink to={`/item/${encodeURIComponent(album.library_content_id)}`}>
          {MUSIC_LABELS.inLibrary}
        </ViewTransitionLink>
      </Button>
    );
  } else if (!state && album.request.requestable) {
    action = (
      <Button
        size="sm"
        className="w-full"
        disabled={create.isPending}
        onClick={() =>
          create.mutate({
            media_type: "music",
            mbid: album.mbid,
            title: album.title,
            year: album.year || undefined,
            overview: album.overview || undefined,
          })
        }
      >
        {create.isPending ? MUSIC_LABELS.requesting : MUSIC_LABELS.request}
      </Button>
    );
  } else if (!state && album.request.reason) {
    action = (
      <p className="text-muted-foreground text-[0.75rem]">
        {album.request.reason === "no_music_server"
          ? MUSIC_LABELS.noMusicServer
          : formatRequestReason(album.request.reason)}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {artwork}
      <div className="min-w-0">
        <div dir="auto" className="bidi-text truncate text-sm font-medium" title={album.title}>
          {album.title}
        </div>
        {meta ? <div className="text-muted-foreground truncate text-xs">{meta}</div> : null}
      </div>
      {action}
    </div>
  );
}
