package requests

import "testing"

// A music request stores its album ID and provider, and its integer key never
// collides with a movie that has the same TMDB number.
func TestMusicRequestKeyDatabase(t *testing.T) {
	repo, _ := lifecycleTestRepository(t)
	ctx := t.Context()
	mbid := "0b1a2f2e-0b8d-3b0e-a4a9-6d4f2f6c8e21"
	key := MusicRequestKey(mbid)
	insertLifecycleRequest(t, repo, "movie", 1, key, StatusPending)
	input, err := normalizeMusicInput(CreateRequestInput{MediaType: MediaTypeMusic, MBID: mbid, Title: "Bad"})
	if err != nil {
		t.Fatal(err)
	}
	created, err := repo.CreateRequest(ctx, CreateRequestRecord{
		ID: "album", Input: input, Status: StatusPending, Outcome: OutcomeActive,
		Requester: Viewer{UserID: 1, ProfileID: "profile"},
	})
	if err != nil {
		t.Fatalf("create album request: %v", err)
	}
	if created.MBID != mbid || created.TMDBID != key || created.MediaType != MediaTypeMusic {
		t.Fatalf("created = %+v", created)
	}
	active, err := repo.ListActiveByTMDB(ctx, MediaTypeMusic, []int{key})
	if err != nil {
		t.Fatal(err)
	}
	if got := active[key]; got == nil || got.ID != "album" {
		t.Fatalf("active music request = %+v", got)
	}
	movies, err := repo.ListActiveByTMDB(ctx, MediaTypeMovie, []int{key})
	if err != nil {
		t.Fatal(err)
	}
	if got := movies[key]; got == nil || got.ID != "movie" {
		t.Fatalf("active movie request = %+v", got)
	}
}
