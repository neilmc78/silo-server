-- +goose Up
-- +goose StatementBegin
-- Music requests: an album, named by its MusicBrainz release group, sent to a
-- music router such as Lidarr. MusicBrainz IDs are UUIDs, kept in mbid; the
-- integer tmdb_id column, which the request code keys on, holds a positive key
-- derived from the MBID for these rows (requests.MusicRequestKey). provider
-- says which of the two names the title.
ALTER TABLE public.media_requests
    ADD COLUMN IF NOT EXISTS mbid text NOT NULL DEFAULT '';

ALTER TABLE public.media_requests DROP CONSTRAINT IF EXISTS media_requests_provider_check;
ALTER TABLE public.media_requests
    ADD CONSTRAINT media_requests_provider_check CHECK (provider IN ('tmdb', 'musicbrainz'));

ALTER TABLE public.media_requests DROP CONSTRAINT IF EXISTS media_requests_media_type_check;
ALTER TABLE public.media_requests
    ADD CONSTRAINT media_requests_media_type_check CHECK (media_type IN ('movie', 'series', 'music'));

-- A music request is a MusicBrainz one with an MBID; a movie or series is a
-- TMDB one without.
ALTER TABLE public.media_requests
    ADD CONSTRAINT media_requests_music_identity_check CHECK (
        (media_type = 'music') = (provider = 'musicbrainz')
        AND (provider = 'musicbrainz') = (mbid <> '')
    );

ALTER TABLE public.media_request_follows DROP CONSTRAINT IF EXISTS media_request_follows_media_type_check;
ALTER TABLE public.media_request_follows
    ADD CONSTRAINT media_request_follows_media_type_check CHECK (media_type IN ('movie', 'series', 'music'));
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
DELETE FROM public.media_request_follows WHERE media_type = 'music';
DELETE FROM public.media_requests WHERE media_type = 'music';
ALTER TABLE public.media_request_follows DROP CONSTRAINT IF EXISTS media_request_follows_media_type_check;
ALTER TABLE public.media_request_follows
    ADD CONSTRAINT media_request_follows_media_type_check CHECK (media_type IN ('movie', 'series'));
ALTER TABLE public.media_requests DROP CONSTRAINT IF EXISTS media_requests_music_identity_check;
ALTER TABLE public.media_requests DROP CONSTRAINT IF EXISTS media_requests_media_type_check;
ALTER TABLE public.media_requests
    ADD CONSTRAINT media_requests_media_type_check CHECK (media_type IN ('movie', 'series'));
ALTER TABLE public.media_requests DROP CONSTRAINT IF EXISTS media_requests_provider_check;
ALTER TABLE public.media_requests
    ADD CONSTRAINT media_requests_provider_check CHECK (provider IN ('tmdb'));
ALTER TABLE public.media_requests DROP COLUMN IF EXISTS mbid;
-- +goose StatementEnd
