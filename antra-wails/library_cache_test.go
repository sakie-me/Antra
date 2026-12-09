package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

const sampleLibrary = `{"liked_songs_count":12,"playlists":[{"id":"p1","name":"Mix"}]}`

func TestLibraryCacheRoundTrip(t *testing.T) {
	path := filepath.Join(t.TempDir(), "sub", "cache.json") // folder does not exist yet
	acct := cacheAccountKey("secret-cookie")
	if err := writeLibraryCache(path, acct, sampleLibrary, time.Unix(1700000000, 0)); err != nil {
		t.Fatal(err)
	}
	got := readLibraryCache(path, acct)
	var lib map[string]any
	if err := json.Unmarshal([]byte(got), &lib); err != nil {
		t.Fatalf("not JSON: %v (%q)", err, got)
	}
	if lib["liked_songs_count"] != float64(12) || lib["cached_at"] != float64(1700000000) {
		t.Fatalf("unexpected content: %v", lib)
	}
	if info, _ := os.Stat(path); info.Mode().Perm() != 0o600 {
		t.Fatalf("cache should be private, got %v", info.Mode().Perm())
	}
}

func TestLibraryCacheNeverStoresTheSecret(t *testing.T) {
	path := filepath.Join(t.TempDir(), "cache.json")
	if err := writeLibraryCache(path, cacheAccountKey("TOP-SECRET-SP-DC"), sampleLibrary, time.Now()); err != nil {
		t.Fatal(err)
	}
	raw, _ := os.ReadFile(path)
	if strings.Contains(string(raw), "TOP-SECRET-SP-DC") {
		t.Fatal("the cookie must not be written to the cache")
	}
}

func TestLibraryCacheIgnoredForAnotherAccount(t *testing.T) {
	path := filepath.Join(t.TempDir(), "cache.json")
	if err := writeLibraryCache(path, cacheAccountKey("alice"), sampleLibrary, time.Now()); err != nil {
		t.Fatal(err)
	}
	if got := readLibraryCache(path, cacheAccountKey("bob")); got != "" {
		t.Fatalf("another account's library must not be shown, got %q", got)
	}
	if got := readLibraryCache(path, ""); got != "" {
		t.Fatalf("no account, no cache, got %q", got)
	}
}

func TestLibraryCacheKeepsLastGoodCopyOnFailure(t *testing.T) {
	path := filepath.Join(t.TempDir(), "cache.json")
	acct := cacheAccountKey("alice")
	if err := writeLibraryCache(path, acct, sampleLibrary, time.Now()); err != nil {
		t.Fatal(err)
	}
	for _, bad := range []string{`{"error":"timed out"}`, ``, `not json`, `null`, `[]`} {
		if err := writeLibraryCache(path, acct, bad, time.Now()); err != nil {
			t.Fatalf("%q: %v", bad, err)
		}
	}
	if got := readLibraryCache(path, acct); !strings.Contains(got, `"liked_songs_count":12`) {
		t.Fatalf("a failed fetch must not replace the good copy, got %q", got)
	}
}

func TestLibraryCacheSurvivesCorruption(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "cache.json")
	acct := cacheAccountKey("alice")
	for _, junk := range []string{"", "{", `{"version":99,"account":"` + acct + `","library":{}}`, `{"version":1,"account":"` + acct + `","library":{"error":"x"}}`} {
		if err := os.WriteFile(path, []byte(junk), 0o600); err != nil {
			t.Fatal(err)
		}
		if got := readLibraryCache(path, acct); got != "" {
			t.Fatalf("junk %q should read as no cache, got %q", junk, got)
		}
	}
	if got := readLibraryCache(filepath.Join(dir, "missing.json"), acct); got != "" {
		t.Fatalf("missing file: %q", got)
	}
	if entries, _ := os.ReadDir(dir); len(entries) != 1 {
		t.Fatalf("no temp files should be left behind, got %d entries", len(entries))
	}
}
