package requests

import (
	"context"
	"fmt"
	"hash/fnv"
	"regexp"
	"strings"
)

// Music requests name an album by its MusicBrainz release group, a UUID kept
// in Request.MBID. The request code keys titles on an integer (the tmdb_id
// column, presence and duplicate checks, follows), so a music request carries
// MusicRequestKey(MBID) there. provider ('musicbrainz') and media_type
// ('music') keep the keys apart from TMDB IDs. Two albums sharing a key is a
// 1-in-2^31 chance per pair; the second one is then refused as already
// requested until the first completes.

// lidarrCapability is the Lidarr request router's capability ID. Its servers
// take music requests only.
const lidarrCapability = "lidarr"

// musicProvider is media_requests.provider for a music request.
const musicProvider = "musicbrainz"

var mbidPattern = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)

// NormalizeMBID returns id lowercased and trimmed, or "" when it is not a
// MusicBrainz ID.
func NormalizeMBID(id string) string {
	id = strings.ToLower(strings.TrimSpace(id))
	if !mbidPattern.MatchString(id) {
		return ""
	}
	return id
}

// MusicRequestKey is the positive integer a music request is keyed on.
func MusicRequestKey(mbid string) int {
	h := fnv.New32a()
	_, _ = h.Write([]byte(NormalizeMBID(mbid)))
	key := int(h.Sum32() & 0x7fffffff)
	if key == 0 {
		key = 1
	}
	return key
}

// requestProvider is the media_requests.provider a media type's requests use.
func requestProvider(mediaType MediaType) string {
	if mediaType == MediaTypeMusic {
		return musicProvider
	}
	return "tmdb"
}

// normalizeMusicInput checks an album request: a MusicBrainz release group and
// a title. The client's title, year and overview are kept, since there is no
// TMDB detail to replace them; the album's cover comes from its MBID, so no
// art is stored.
func normalizeMusicInput(input CreateRequestInput) (CreateRequestInput, error) {
	input.MediaType = MediaTypeMusic
	input.MBID = NormalizeMBID(input.MBID)
	if input.MBID == "" {
		return CreateRequestInput{}, fmt.Errorf("%w: mbid is required", ErrInvalidInput)
	}
	input.TMDBID = MusicRequestKey(input.MBID)
	input.TVDBID = nil
	input.IMDbID = ""
	input.Title = strings.TrimSpace(input.Title)
	input.Overview = strings.TrimSpace(input.Overview)
	input.PosterPath, input.BackdropPath = "", ""
	input.Seasons, input.WholeSeries = nil, false
	if input.Title == "" {
		return CreateRequestInput{}, fmt.Errorf("%w: title is required", ErrInvalidInput)
	}
	if input.Year != nil && *input.Year <= 0 {
		input.Year = nil
	}
	return input, nil
}

// musicRequestable reports whether an enabled download server takes albums.
// Without one an album request would only wait for the library, so clients
// offer album requests only while this holds.
func (s *Service) musicRequestable(ctx context.Context) (bool, error) {
	integrations, err := s.store.ListIntegrations(ctx)
	if err != nil {
		return false, err
	}
	for _, in := range integrations {
		if in.Enabled && in.CapabilityID != "" && integrationSupportsMediaType(in, MediaTypeMusic) {
			return true, nil
		}
	}
	return false, nil
}

// AlbumCandidate is one album a music metadata source found.
type AlbumCandidate struct {
	MBID     string
	Title    string
	Year     int
	Overview string
	ImageURL string
}

// AlbumSearcher finds albums by free text in the server's music metadata
// sources (metadata.MetadataService.SearchMusicAlbums).
type AlbumSearcher interface {
	SearchMusicAlbums(ctx context.Context, query string) ([]AlbumCandidate, error)
}

// SetAlbumSearcher wires the album search behind SearchAlbums.
func (s *Service) SetAlbumSearcher(a AlbumSearcher) { s.albums = a }

// AlbumResult is one album to request, with its library and request state.
type AlbumResult struct {
	MBID             string
	Title            string
	Year             int
	Overview         string
	ImageURL         string
	Availability     Availability
	LibraryContentID string
	Request          RequestState
}

// SearchAlbums lists the albums the music sources find for query, marked as
// in the library or requested as a movie search marks titles. It answers
// none while no server takes albums.
func (s *Service) SearchAlbums(ctx context.Context, viewer Viewer, query string) ([]AlbumResult, error) {
	if s == nil || s.store == nil {
		return nil, fmt.Errorf("request service is not configured")
	}
	ctx = withPolicyCache(ctx)
	if err := s.ensureDiscoveryAllowed(ctx, viewer); err != nil {
		return nil, err
	}
	query = strings.TrimSpace(query)
	if query == "" {
		return nil, fmt.Errorf("%w: query is required", ErrInvalidInput)
	}
	out := []AlbumResult{}
	if s.albums == nil {
		return out, nil
	}
	found, err := s.albums.SearchMusicAlbums(ctx, query)
	if err != nil {
		return nil, err
	}
	var candidates []PresenceCandidate
	var keys []int
	seen := map[string]bool{}
	albums := found[:0]
	for _, album := range found {
		album.MBID = NormalizeMBID(album.MBID)
		if album.MBID == "" || seen[album.MBID] {
			continue
		}
		seen[album.MBID] = true
		albums = append(albums, album)
		key := MusicRequestKey(album.MBID)
		keys = append(keys, key)
		candidates = append(candidates, PresenceCandidate{TMDBID: key, MBID: album.MBID})
	}
	if len(albums) == 0 {
		return out, nil
	}
	policy, err := s.EffectivePolicy(ctx, viewer.UserID)
	if err != nil {
		return nil, err
	}
	present, err := s.lookupPresence(ctx, MediaTypeMusic, candidates)
	if err != nil {
		return nil, err
	}
	active, err := s.store.ListActiveByTMDB(ctx, MediaTypeMusic, keys)
	if err != nil {
		return nil, err
	}
	// Albums are found without a download server, so people can see what
	// exists; only a server that takes albums makes them requestable.
	serverTakesAlbums, err := s.musicRequestable(ctx)
	if err != nil {
		return nil, err
	}
	for _, album := range albums {
		key := MusicRequestKey(album.MBID)
		match := present[key]
		activeRequest := active[key]
		if activeRequest != nil && activeRequest.MBID != album.MBID {
			activeRequest = nil // another album sharing the key
		}
		out = append(out, AlbumResult{
			MBID:             album.MBID,
			Title:            album.Title,
			Year:             album.Year,
			Overview:         album.Overview,
			ImageURL:         album.ImageURL,
			Availability:     availabilityValue(match.Available),
			LibraryContentID: match.ContentID,
			Request:          albumRequestState(requestStateFor(viewer, policy, match.Available, activeRequest), serverTakesAlbums),
		})
	}
	return out, nil
}

// ReasonNoMusicServer marks an album that cannot be requested because no
// enabled download server takes albums.
const ReasonNoMusicServer = "no_music_server"

// albumRequestState withholds a request when no download server takes albums.
func albumRequestState(state RequestState, serverTakesAlbums bool) RequestState {
	if !serverTakesAlbums && state.Requestable {
		state.Requestable = false
		state.Reason = ReasonNoMusicServer
	}
	return state
}

// normalizeListMediaType accepts the media types a request list can filter
// on: the TMDB types and music.
func normalizeListMediaType(mediaType MediaType) (MediaType, error) {
	if MediaType(strings.ToLower(strings.TrimSpace(string(mediaType)))) == MediaTypeMusic {
		return MediaTypeMusic, nil
	}
	return normalizeMediaType(mediaType)
}
