package metadata

import (
	"context"
	"testing"

	"github.com/Silo-Server/silo-server/internal/models"
)

type typedFolderRepo map[int]string

func (r typedFolderRepo) GetByID(_ context.Context, id int) (*models.MediaFolder, error) {
	return &models.MediaFolder{ID: id, Type: r[id]}, nil
}

func (r typedFolderRepo) ListByIDs(context.Context, []int) ([]*models.MediaFolder, error) {
	return nil, nil
}

// A music library's albums are audiobook items whose manual match and
// refresh must ask the library's music sources, as the enricher does.
func TestLibraryChainLevelSendsAlbumsToTheMusicChain(t *testing.T) {
	s := &MetadataService{folderRepo: typedFolderRepo{1: "music", 2: "audiobooks"}}
	for _, c := range []struct {
		folder      int
		level, want string
	}{
		{1, "audiobook", "music"},
		{2, "audiobook", "audiobook"},
		{1, "movie", "movie"},
		{0, "audiobook", "audiobook"},
	} {
		if got := s.libraryChainLevel(t.Context(), c.folder, c.level); got != c.want {
			t.Errorf("libraryChainLevel(%d, %q) = %q, want %q", c.folder, c.level, got, c.want)
		}
	}
}
