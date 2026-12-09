/* Pure helpers for the Spotify "My Library" tab (no DOM, so the node tests can
   run the shipped code: see test_spotify_library.cjs). */

import type { PlaylistSort } from './lib/libraryPrefs';

export interface SpotifyPlaylistItem {
  id: string;
  name: string;
  url: string;
  image_url?: string;
  track_count: number;
  owner_id: string;
  is_algorithmic: boolean;
  description?: string;
  folder_path?: Array<{ id: string; name: string }>;
}

export interface SpotifyPlaylistFolder {
  /** Spotify folder URI. '' is the invisible root. */
  id: string;
  /** May be '' for a folder Spotify returned without a name (the UI labels it). */
  name: string;
  path: string[];
  playlists: SpotifyPlaylistItem[];
  children: SpotifyPlaylistFolder[];
  playlist_count: number;
}

export function buildSpotifyPlaylistTree(playlists: SpotifyPlaylistItem[]): SpotifyPlaylistFolder[] {
  const root: SpotifyPlaylistFolder = {
    id: '',
    name: '',
    path: [],
    playlists: [],
    children: [],
    playlist_count: 0,
  };

  for (const playlist of playlists) {
    let node = root;
    for (const part of playlist.folder_path || []) {
      let child = node.children.find((folder) => folder.id === part.id);
      if (!child) {
        child = {
          id: part.id,
          name: part.name || '',
          path: [...node.path, part.id],
          playlists: [],
          children: [],
          playlist_count: 0,
        };
        node.children.push(child);
      }
      node = child;
    }
    node.playlists.push(playlist);
  }

  const countPlaylists = (folder: SpotifyPlaylistFolder): number => {
    folder.playlist_count = folder.playlists.length
      + folder.children.reduce((total, child) => total + countPlaylists(child), 0);
    return folder.playlist_count;
  };
  countPlaylists(root);
  return [root];
}

// ── Playlist ordering ───────────────────────────────────────────────────────

/** Key under which the manual order of one list is stored (see libraryPrefs). */
export function orderScope(folderId: string, kind: 'folders' | 'playlists'): string {
  return `${folderId}|${kind}`;
}

function orderItems<T extends { id: string }>(
  items: T[],
  mode: PlaylistSort,
  saved: string[] | undefined,
  nameOf: (item: T) => string,
): T[] {
  if (mode === 'alpha') {
    return [...items].sort((a, b) => {
      const an = nameOf(a);
      const bn = nameOf(b);
      if (!an && bn) return 1;   // unnamed last
      if (an && !bn) return -1;
      return an.localeCompare(bn, undefined, { sensitivity: 'base' });
    });
  }
  if (mode === 'manual' && saved && saved.length) {
    const pos = new Map(saved.map((id, i) => [id, i] as const));
    const known = items.filter((i) => pos.has(i.id)).sort((a, b) => pos.get(a.id)! - pos.get(b.id)!);
    // Items the saved order has never seen (new playlist, new folder) go first
    // so they are noticed, in Spotify's own order.
    const fresh = items.filter((i) => !pos.has(i.id));
    return [...fresh, ...known];
  }
  return items; // 'recent': Spotify's own order (its default "Recents")
}

/**
 * Return the tree with every folder's sub-folders and playlists ordered.
 * Never mutates its input. (Folders are always shown above playlists: that is
 * the renderer's job, not an ordering choice.)
 */
export function sortPlaylistTree(
  folders: SpotifyPlaylistFolder[],
  mode: PlaylistSort,
  order: Record<string, string[]> = {},
): SpotifyPlaylistFolder[] {
  return folders.map((folder) => ({
    ...folder,
    children: sortPlaylistTree(
      orderItems(folder.children, mode, order[orderScope(folder.id, 'folders')], (f) => f.name),
      mode,
      order,
    ),
    playlists: orderItems(folder.playlists, mode, order[orderScope(folder.id, 'playlists')], (p) => p.name),
  }));
}

/**
 * The order currently on screen, as a manual-order map: one list of ids per
 * folder (its sub-folders and its playlists). Used when the user switches to
 * manual order (or starts dragging) from another mode, so the list does not
 * jump: manual starts from what they were looking at.
 */
export function snapshotOrder(folders: SpotifyPlaylistFolder[]): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const walk = (list: SpotifyPlaylistFolder[]) => {
    for (const folder of list) {
      if (folder.children.length) out[orderScope(folder.id, 'folders')] = folder.children.map((c) => c.id);
      if (folder.playlists.length) out[orderScope(folder.id, 'playlists')] = folder.playlists.map((p) => p.id);
      walk(folder.children);
    }
  };
  walk(folders);
  return out;
}

// ── Saved albums ────────────────────────────────────────────────────────────

export interface SpotifyArtistRef {
  id: string;
  name: string;
}

export interface SpotifyAlbumItem {
  id: string;
  name: string;
  url: string;
  image_url?: string;
  /** Display string, artists joined with ", ". Never split it: names contain commas. */
  artists?: string;
  /** Structured artists, primary first. Absent on data from an older backend. */
  artist_list?: SpotifyArtistRef[];
  year?: number | null;
  /** Lower-case: album | single | ep | compilation (or whatever Spotify sends). */
  album_type?: string | null;
  track_count?: number | null;
  /** ISO date the album was saved. */
  added_at?: string | null;
}

export interface SpotifyFollowedArtist {
  id: string;
  name: string;
  url?: string;
  image_url?: string;
}

export interface AlbumArtistGroup {
  key: string;
  name: string;
  image_url?: string;
  albums: SpotifyAlbumItem[];
}

const UNKNOWN_KEY = 'unknown';

/**
 * Group saved albums under their primary (first) artist.
 *
 * - Grouped by artist id when known, so two different artists with the same
 *   name stay apart; by lower-cased name otherwise.
 * - A Map, never a plain object: an artist called "constructor" or "__proto__"
 *   must not break (or poison) the grouping.
 * - The group picture is the artist's photo when we follow them, otherwise the
 *   cover of their first album that has one.
 * - Groups are sorted by name ("unknown" last), albums by year then name.
 */
export function groupAlbumsByArtist(
  albums: SpotifyAlbumItem[],
  followed: SpotifyFollowedArtist[] = [],
  unknownLabel = 'Unknown artist',
): AlbumArtistGroup[] {
  const photos = new Map<string, string>();
  for (const artist of followed) {
    if (artist.id && artist.image_url) photos.set(artist.id, artist.image_url);
  }

  const groups = new Map<string, AlbumArtistGroup>();
  for (const album of albums) {
    const primary = album.artist_list && album.artist_list.length ? album.artist_list[0] : undefined;
    const name = ((primary && primary.name) || album.artists || '').trim();
    const key = primary && primary.id
      ? `id:${primary.id}`
      : name ? `name:${name.toLocaleLowerCase()}` : UNKNOWN_KEY;

    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        name: name || unknownLabel,
        image_url: primary && primary.id ? photos.get(primary.id) : undefined,
        albums: [],
      };
      groups.set(key, group);
    }
    group.albums.push(album);
  }

  const byName = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' });
  const list = [...groups.values()];
  for (const group of list) {
    group.albums.sort((a, b) => ((a.year ?? 9999) - (b.year ?? 9999)) || byName(a.name, b.name));
    if (!group.image_url) group.image_url = group.albums.find((a) => a.image_url)?.image_url;
  }
  list.sort((a, b) => {
    if (a.key === UNKNOWN_KEY) return 1;
    if (b.key === UNKNOWN_KEY) return -1;
    return byName(a.name, b.name);
  });
  return list;
}
