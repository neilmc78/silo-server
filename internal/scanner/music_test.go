package scanner

import "testing"

func TestApplyMusicTagsReadsAlbumArtistAndTrackTitles(t *testing.T) {
	book := &parsedAudiobook{
		Title:     "Track One",
		Authors:   []string{"Simon", "Garfunkel"},
		Narrators: []string{"Someone"},
		Series:    "Bridge",
		Overview:  "Ripped by EAC",
		Files: []parsedAudiobookFile{
			{Path: "/m/Simon & Garfunkel/Bridge/01 - Bridge.flac", Duration: 290, Tags: map[string]string{
				"album": "Bridge over Troubled Water", "album_artist": "Simon & Garfunkel", "artist": "Simon & Garfunkel", "title": "Bridge over Troubled Water",
			}},
			{Path: "/m/Simon & Garfunkel/Bridge/02 - El Condor Pasa.flac", Duration: 186, Tags: map[string]string{}},
		},
	}
	applyMusicTags(book, "")

	if book.Title != "Bridge over Troubled Water" {
		t.Errorf("title = %q", book.Title)
	}
	if len(book.Authors) != 1 || book.Authors[0] != "Simon & Garfunkel" || book.Author != "Simon & Garfunkel" {
		t.Errorf("authors = %q (%q)", book.Authors, book.Author)
	}
	if book.Narrators != nil || book.Series != "" || book.Overview != "" {
		t.Errorf("audiobook fields kept: narrators=%q series=%q overview=%q", book.Narrators, book.Series, book.Overview)
	}
	if got := book.Files[0].Chapters; len(got) != 1 || got[0].Title != "Bridge over Troubled Water" || got[0].EndSeconds != 290 {
		t.Errorf("track 1 chapters = %+v", got)
	}
	if got := book.Files[1].Chapters; len(got) != 1 || got[0].Title != "02 - El Condor Pasa" || got[0].Index != 1 {
		t.Errorf("track 2 chapters = %+v", got)
	}
}

func TestMusicArtistsFallsBackToArtistAndSplitsOnSemicolons(t *testing.T) {
	got := musicArtists(map[string]string{"artist": "Daft Punk; Pharrell Williams;daft punk"})
	if len(got) != 2 || got[0] != "Daft Punk" || got[1] != "Pharrell Williams" {
		t.Errorf("artists = %q", got)
	}
}

func TestMusicFeaturedArtistsReadsArtistAndTitleCredits(t *testing.T) {
	files := []parsedAudiobookFile{
		{Tags: map[string]string{"artist": "Cheryl Cole", "title": "3 Words (feat. will.i.am)"}},
		{Tags: map[string]string{"artist": "Cheryl Cole feat. August Rigo", "title": "Better to Lie"}},
		{Tags: map[string]string{"artist": "Cheryl Cole; Will.I.Am", "title": "Boy Like You [ft. Dizzee Rascal & Calvin Harris]"}},
		{Tags: map[string]string{"artist": "Cheryl Cole", "title": "Parachute"}},
	}
	got := musicFeaturedArtists(files, []string{"Cheryl Cole"})
	want := []string{"will.i.am", "August Rigo", "Dizzee Rascal", "Calvin Harris"}
	if len(got) != len(want) {
		t.Fatalf("featured = %q, want %q", got, want)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Fatalf("featured = %q, want %q", got, want)
		}
	}
}

// Records split an album across "Vinyl" or "LP" folders, often named with the
// record size first; like CD folders, they are one album's discs.
func TestRecordFoldersAreDiscs(t *testing.T) {
	for name, want := range map[string]int{
		"12 Vinyl 01":      1,
		"12 Vinyl 02":      2,
		"Vinyl 3":          3,
		"LP1":              1,
		"CD 5":             5,
		"Digital Media 01": 1,
		"Digital Media 04": 4,
		`12" LP 2`:         2,
		"72 Seasons":       0,
		"Vinyl":            0,
		"12 Songs":         0,
	} {
		if got := audiobookDiscNumber(name); got != want {
			t.Errorf("audiobookDiscNumber(%q) = %d, want %d", name, got, want)
		}
	}
}

func TestAlbumFolderYearBeatsReissueTag(t *testing.T) {
	book := &parsedAudiobook{
		Year:        2012,
		ReleaseDate: "2012",
		Files:       []parsedAudiobookFile{{Path: "/m/The Prodigy/The Fat of the Land (1997)/CD 01/01.mp3"}},
	}
	applyMusicTags(book, "/m/The Prodigy/The Fat of the Land (1997)")
	if book.Year != 1997 || book.ReleaseDate != "" {
		t.Fatalf("year %d, release date %q; want 1997 and none", book.Year, book.ReleaseDate)
	}
	for folder, want := range map[string]int{"1994 - Music for the Jilted Generation": 1994, "Experience [1992]": 1992, "72 Seasons": 0, "1999": 0} {
		if got := musicFolderYear(folder); got != want {
			t.Errorf("musicFolderYear(%q) = %d, want %d", folder, got, want)
		}
	}
}

func TestAlbumArtistTakesTheArtistFolderSpelling(t *testing.T) {
	folder := "/m/The Prodigy/The Fat of the Land (1997)"
	if got := musicFolderArtistSpelling([]string{"Prodigy"}, folder); got[0] != "The Prodigy" {
		t.Fatalf("got %q, want The Prodigy", got)
	}
	if got := musicFolderArtistSpelling([]string{"the prodigy"}, folder); got[0] != "The Prodigy" {
		t.Fatalf("got %q, want The Prodigy", got)
	}
	if got := musicFolderArtistSpelling([]string{"Liam Howlett"}, folder); got[0] != "Liam Howlett" {
		t.Fatalf("another artist must keep its name, got %q", got)
	}
	if got := musicFolderArtistSpelling([]string{"The The"}, "/m/The The/Soul Mining"); got[0] != "The The" {
		t.Fatalf("got %q", got)
	}
}
