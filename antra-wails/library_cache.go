package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"os"
	"path/filepath"
	"time"
)

// Local copy of the last Spotify library the backend returned.
//
// Fetching a big library takes many seconds, so the UI shows this copy at once
// and refreshes in the background. The file holds the library (playlist names,
// covers, album list) and NEVER the sp_dc cookie: it only records a short hash of
// it, so a copy belonging to another Spotify account is ignored, not shown.

const (
	spotifyLibraryCacheFile    = "spotify_library_cache.json"
	spotifyLibraryCacheVersion = 1
)

type libraryCacheFile struct {
	Version int             `json:"version"`
	Account string          `json:"account"`
	SavedAt int64           `json:"saved_at"`
	Library json.RawMessage `json:"library"`
}

// cacheAccountKey identifies the account without keeping the secret: the first
// 16 hex characters of SHA-256(secret). Empty secret -> empty key (no caching).
func cacheAccountKey(secret string) string {
	if secret == "" {
		return ""
	}
	sum := sha256.Sum256([]byte(secret))
	return hex.EncodeToString(sum[:])[:16]
}

// libraryLooksUsable: valid JSON object, no "error" key.
func libraryLooksUsable(library string) bool {
	var probe map[string]json.RawMessage
	if err := json.Unmarshal([]byte(library), &probe); err != nil || probe == nil {
		return false
	}
	_, hasError := probe["error"]
	return !hasError
}

// writeLibraryCache stores `library` for `account`, atomically (a crash or a
// full disk can never leave a half-written file in place of a good one).
func writeLibraryCache(path, account, library string, now time.Time) error {
	if account == "" || !libraryLooksUsable(library) {
		return nil // nothing worth keeping; not an error
	}
	data, err := json.Marshal(libraryCacheFile{
		Version: spotifyLibraryCacheVersion,
		Account: account,
		SavedAt: now.Unix(),
		Library: json.RawMessage(library),
	})
	if err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	tmp, err := os.CreateTemp(filepath.Dir(path), filepath.Base(path)+".*.tmp")
	if err != nil {
		return err
	}
	tmpName := tmp.Name()
	_, werr := tmp.Write(data)
	cerr := tmp.Close()
	if werr != nil || cerr != nil {
		os.Remove(tmpName)
		if werr != nil {
			return werr
		}
		return cerr
	}
	if err := os.Chmod(tmpName, 0o600); err != nil {
		os.Remove(tmpName)
		return err
	}
	if err := os.Rename(tmpName, path); err != nil {
		os.Remove(tmpName)
		return err
	}
	return nil
}

// readLibraryCache returns the cached library JSON with a "cached_at" field
// (unix seconds) added, or "" when there is nothing trustworthy to show: no
// file, unreadable, wrong version, or saved for a different account.
func readLibraryCache(path, account string) string {
	if account == "" {
		return ""
	}
	raw, err := os.ReadFile(path)
	if err != nil {
		return ""
	}
	var file libraryCacheFile
	if err := json.Unmarshal(raw, &file); err != nil {
		return ""
	}
	if file.Version != spotifyLibraryCacheVersion || file.Account != account || !libraryLooksUsable(string(file.Library)) {
		return ""
	}
	var library map[string]json.RawMessage
	if err := json.Unmarshal(file.Library, &library); err != nil {
		return ""
	}
	stamp, _ := json.Marshal(file.SavedAt)
	library["cached_at"] = stamp
	out, err := json.Marshal(library)
	if err != nil {
		return ""
	}
	return string(out)
}

func spotifyLibraryCachePath() string {
	return filepath.Join(getAppDataDir(), spotifyLibraryCacheFile)
}

func (a *App) spotifyAccountKey() string {
	return cacheAccountKey(a.GetConfig().SpotifySpDc)
}

// GetCachedSpotifyLibrary returns the last library saved on this machine for
// the current Spotify account, or "" if there is none. It never touches the
// network, so the UI can show it immediately.
func (a *App) GetCachedSpotifyLibrary() string {
	return readLibraryCache(spotifyLibraryCachePath(), a.spotifyAccountKey())
}

// GetSpotifyLibrary returns the user's Spotify library (Liked Songs + playlists
// + albums + artists), fresh from the backend, and keeps a copy for next time.
// Returns a JSON string: the library object or {"error":"..."}. A failed fetch
// leaves the previous copy untouched.
func (a *App) GetSpotifyLibrary() string {
	library := a.fetchSpotifyLibrary()
	if key := a.spotifyAccountKey(); key != "" {
		_ = writeLibraryCache(spotifyLibraryCachePath(), key, library, time.Now())
	}
	return library
}
