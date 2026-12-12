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
	applyMusicTags(book)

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
