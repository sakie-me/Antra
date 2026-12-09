"""Spotify saved albums: structured artists, type, track count, saved date.

`SpotifyLibraryClient._get_saved_albums` used to return only a display string
for the artists ("A, B"), which cannot be split back reliably (names contain
commas: "Tyler, The Creator"). It now also returns `artist_list` (id + name,
primary first), `album_type`, `track_count` and `added_at`, each None/[] when
Spotify does not send it, so the desktop UI can group albums by artist and show
only the columns that have data.

Real method; only the GraphQL call is replaced.   Run:  python antra/core/test_spotify_saved_albums.py
"""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from antra.core.spotify_library import SpotifyLibraryClient  # noqa: E402

FAILS: list[str] = []


def check(label, ok, detail=""):
    if not ok:
        FAILS.append(label)
        print(f"  FAIL  {label} :: {detail}")


def album(uri, name, artists, **extra):
    data = {
        "__typename": "Album",
        "uri": uri,
        "name": name,
        "artists": {"items": [{"uri": f"spotify:artist:{a[0]}", "profile": {"name": a[1]}} for a in artists]},
        "coverArt": {"sources": [{"url": "http://x/c.jpg"}]},
    }
    data.update(extra)
    return data


ITEMS = [
    {"addedAt": {"isoString": "2026-01-02T03:04:05Z"},
     "item": {"data": album("spotify:album:1", "Forever", [("T1", "Tyler, The Creator")],
                            albumType="ALBUM", date={"isoString": "2024-05-06T00:00:00Z"},
                            tracksV2={"totalCount": 0})}},
    {"item": {"data": album("spotify:album:2", "Odd", [("A1", "Ado"), ("B1", "Camellia")],
                            type={"weird": 1}, tracks={"total": 12})}},
    {"item": {"data": album("spotify:album:3", "NoInfo", [])}},
]


def fetch():
    client = object.__new__(SpotifyLibraryClient)
    client._graphql = lambda op, variables, h: {
        "data": {"me": {"libraryV3": {"items": ITEMS if variables["offset"] == 0 else []}}}
    }
    return {a["id"]: a for a in client._get_saved_albums()}


albums = fetch()
check("three albums come back", sorted(albums) == ["1", "2", "3"], sorted(albums))

a = albums["1"]
check("artist ids and names kept, commas intact", a["artist_list"] == [{"id": "T1", "name": "Tyler, The Creator"}], a["artist_list"])
check("type is lower-cased", a["album_type"] == "album", a["album_type"])
check("year comes from the release date", a["year"] == 2024, a["year"])
check("a real zero track count stays 0 (not None)", a["track_count"] == 0, a["track_count"])
check("saved date kept", a["added_at"] == "2026-01-02T03:04:05Z", a["added_at"])

b = albums["2"]
check("several artists keep their order, primary first", [x["id"] for x in b["artist_list"]] == ["A1", "B1"], b["artist_list"])
check("an unreadable type becomes None, not a crash", b["album_type"] is None, b["album_type"])
check("track count read from the other payload shape", b["track_count"] == 12, b["track_count"])
check("missing saved date is None", b["added_at"] is None, b["added_at"])

c = albums["3"]
check("no artists gives an empty list", c["artist_list"] == [], c["artist_list"])
check("missing count and year are None", c["track_count"] is None and c["year"] is None, c)

print("FAILED:" if FAILS else "OK", *FAILS, sep="\n  " if FAILS else " ")
sys.exit(1 if FAILS else 0)
