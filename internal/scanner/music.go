package scanner

import (
	"path/filepath"
	"strings"

	"github.com/Silo-Server/silo-server/internal/fspath"
)

// applyMusicTags rereads a parsed book as a music album. Music libraries run
// the audiobook pipeline (librarykind.IsAudiobook), but music tags mean other
// things than audiobook tags:
//   - the album tag names the album, whatever the track titles say;
//   - album_artist names the album's artists, else the first track's artist;
//     no one narrates, and a band name with "&" or "," stays one artist;
//   - a series, ASIN and overview are audiobook ideas: the comment tag of a
//     music file is a ripper's note, not a synopsis;
//   - every track becomes one chapter named by its title tag, else its file
//     name, so the album page and the player list the tracks.
//
// The path fallbacks the audiobook parse applied stay where the tags named
// nothing.
func applyMusicTags(book *parsedAudiobook) {
	if book == nil || len(book.Files) == 0 {
		return
	}
	first := book.Files[0].Tags
	if album := strings.TrimSpace(first["album"]); album != "" {
		book.Title = album
	}
	if artists := musicArtists(first); len(artists) > 0 {
		book.Authors = artists
	}
	book.Author = ""
	if len(book.Authors) > 0 {
		book.Author = book.Authors[0]
	}
	book.Narrators, book.Narrator = nil, ""
	book.Series, book.SeriesPosition = "", ""
	book.ASIN = ""
	book.Overview = ""
	for i := range book.Files {
		file := &book.Files[i]
		title := strings.TrimSpace(file.Tags["title"])
		if title == "" {
			stem := strings.TrimSuffix(filepath.Base(file.Path), filepath.Ext(file.Path))
			title = fspath.Display(stem)
		}
		end := float64(file.Duration)
		if file.PreciseDuration > 0 {
			end = file.PreciseDuration
		}
		file.Chapters = []ChapterInfo{{
			Index:        i,
			Title:        title,
			StartSeconds: 0,
			EndSeconds:   end,
		}}
	}
}

// musicArtists returns the album's artists: album_artist, else artist. Tag
// writers join several values with ";", which is the only separator read,
// since artist names often hold "&", "," or "/".
func musicArtists(tags map[string]string) []string {
	raw := strings.TrimSpace(tags["album_artist"])
	if raw == "" {
		raw = strings.TrimSpace(tags["artist"])
	}
	var out []string
	seen := make(map[string]bool)
	for _, name := range strings.Split(raw, ";") {
		name = strings.TrimSpace(name)
		key := strings.ToLower(name)
		if name == "" || seen[key] {
			continue
		}
		seen[key] = true
		out = append(out, name)
	}
	return out
}
