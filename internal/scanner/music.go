package scanner

import (
	"path/filepath"
	"regexp"
	"strings"

	"github.com/Silo-Server/silo-server/internal/fspath"
)

// applyMusicTags rereads a parsed book as a music album. Music libraries run
// the audiobook pipeline (librarykind.IsAudiobook), but music tags mean other
// things than audiobook tags:
//   - the album tag names the album, whatever the track titles say;
//   - album_artist names the album's artists, else the first track's artist;
//     a band name with "&" or "," stays one artist;
//   - the narrators are the featured artists (musicFeaturedArtists), which
//     the web app shows as "Featuring";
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
	book.Narrators = musicFeaturedArtists(book.Files, book.Authors)
	book.Narrator = ""
	if len(book.Narrators) > 0 {
		book.Narrator = book.Narrators[0]
	}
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

// musicFeatRE finds a featuring credit: "(feat. X)", "[ft. X]", "featuring X"
// or "feat X", up to a closing bracket or the end of the text.
var musicFeatRE = regexp.MustCompile(`(?i)[\(\[]?\b(?:feat\.?|ft\.|featuring)\s+([^\)\]]+)[\)\]]?`)

// musicFeatSplitRE splits the names of one featuring credit.
var musicFeatSplitRE = regexp.MustCompile(`\s*(?:,|;|&)\s*`)

// musicFeaturedArtists returns the artists a track features besides the
// album's artists, each once in track order: the other names of each
// track's artist tag (split on ";" like musicArtists), and the names after
// "feat.", "ft." or "featuring" in its artist or title tag. Within a
// featuring credit "&", "," and ";" separate names; "and" and "x" do not,
// since names hold them ("Florence and the Machine", "Lil Nas X").
func musicFeaturedArtists(files []parsedAudiobookFile, albumArtists []string) []string {
	seen := make(map[string]bool, len(albumArtists))
	for _, name := range albumArtists {
		seen[strings.ToLower(strings.TrimSpace(name))] = true
	}
	var out []string
	add := func(name string) {
		name = strings.TrimSpace(name)
		key := strings.ToLower(name)
		if name == "" || seen[key] {
			return
		}
		seen[key] = true
		out = append(out, name)
	}
	for _, file := range files {
		artist := file.Tags["artist"]
		for _, text := range []string{artist, file.Tags["title"]} {
			for _, m := range musicFeatRE.FindAllStringSubmatch(text, -1) {
				for _, name := range musicFeatSplitRE.Split(m[1], -1) {
					add(name)
				}
			}
		}
		// What the artist tag names before any featuring credit.
		if loc := musicFeatRE.FindStringIndex(artist); loc != nil {
			artist = artist[:loc[0]]
		}
		for _, name := range strings.Split(artist, ";") {
			add(name)
		}
	}
	return out
}
