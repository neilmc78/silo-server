package api

import (
	"context"

	"github.com/Silo-Server/silo-server/internal/metadata"
	mediarequests "github.com/Silo-Server/silo-server/internal/requests"
)

// musicAlbumSource is the metadata service's album search.
type musicAlbumSource interface {
	SearchMusicAlbums(ctx context.Context, query string) ([]metadata.SearchResult, error)
}

// requestAlbumSearcher adapts the metadata album search to music requests.
type requestAlbumSearcher struct{ source musicAlbumSource }

func (a requestAlbumSearcher) SearchMusicAlbums(ctx context.Context, query string) ([]mediarequests.AlbumCandidate, error) {
	results, err := a.source.SearchMusicAlbums(ctx, query)
	if err != nil {
		return nil, err
	}
	out := make([]mediarequests.AlbumCandidate, 0, len(results))
	for _, r := range results {
		out = append(out, mediarequests.AlbumCandidate{
			MBID:     r.ProviderIDs["musicbrainz"],
			Title:    r.Name,
			Year:     r.Year,
			Overview: r.Overview,
			ImageURL: r.ImageURL,
		})
	}
	return out, nil
}
