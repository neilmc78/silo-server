package scanner

import (
	"path/filepath"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"unicode"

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
// nothing, except the year: an album folder's "(1997)" names the original
// release, and wins over a reissue's tagged year.
func applyMusicTags(book *parsedAudiobook, folderPath string) {
	if book == nil || len(book.Files) == 0 {
		return
	}
	if year := musicFolderYear(folderPath); year > 0 && year != book.Year {
		book.Year = year
		book.ReleaseDate = ""
	}
	first := book.Files[0].Tags
	if album := strings.TrimSpace(first["album"]); album != "" {
		book.Title = album
	}
	if artists := musicArtists(first); len(artists) > 0 {
		book.Authors = artists
	}
	book.Authors = musicFolderArtistSpelling(book.Authors, folderPath)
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

// musicFolderYearRE reads an album folder's year: "Title (1997)",
// "Title [1997]" or "1997 - Title".
var musicFolderYearRE = regexp.MustCompile(`(?:[(\[]((?:19|20)\d{2})[)\]]\s*$)|(?:^((?:19|20)\d{2})\s+-\s+)`)

// musicFolderYear returns the year an album's folder names, or 0.
func musicFolderYear(folderPath string) int {
	m := musicFolderYearRE.FindStringSubmatch(filepath.Base(folderPath))
	if m == nil {
		return 0
	}
	year, _ := strconv.Atoi(m[1] + m[2])
	return year
}

// musicFolderArtistSpelling spells an album artist the way the album's
// artist folder does when the two differ only in a leading "The", case or
// punctuation: a "Prodigy" tag in "The Prodigy/The Fat of the Land (1997)"
// becomes "The Prodigy", so the artist's albums group together.
func musicFolderArtistSpelling(artists []string, folderPath string) []string {
	if folderPath == "" || len(artists) == 0 {
		return artists
	}
	folder := strings.TrimSpace(filepath.Base(filepath.Dir(folderPath)))
	key := musicArtistKey(folder)
	if key == "" {
		return artists
	}
	out := slices.Clone(artists)
	for i, name := range out {
		if musicArtistKey(name) == key {
			out[i] = folder
		}
	}
	return out
}

// musicArtistKey compares artist names without case, punctuation or a
// leading "The".
func musicArtistKey(name string) string {
	var b strings.Builder
	for _, r := range strings.ToLower(name) {
		if unicode.IsLetter(r) || unicode.IsDigit(r) || r == ' ' {
			b.WriteRune(r)
		}
	}
	fields := strings.Fields(b.String())
	if len(fields) > 1 && fields[0] == "the" {
		fields = fields[1:]
	}
	return strings.Join(fields, " ")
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
