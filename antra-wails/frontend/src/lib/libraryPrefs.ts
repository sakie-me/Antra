/*
 * Remembered display choices for the Spotify "My Library" tab:
 *   - which playlist folders are open (default: all closed, so a big library
 *     does not unroll itself at every launch),
 *   - how playlists are sorted (recent / alphabetical / manual),
 *   - the manual order, per folder,
 *   - the display chosen for each section (mixes, saved albums, artists).
 *
 * Kept in localStorage under one versioned key. It is pure display state (no
 * secret, nothing the backend reads), so it does not go through config.json.
 * Everything is keyed by Spotify folder / playlist ids, which already include
 * the account, so two accounts never mix.
 *
 * Pure functions + an injectable storage, so the node tests drive the shipped
 * code. Reading never throws: a missing, corrupt or hand-edited value falls
 * back to the defaults.
 */

export type PlaylistSort = 'recent' | 'alpha' | 'manual';

/** The display choices of each section, and the values each one accepts. */
export const VIEW_CHOICES = {
  mixes: ['grid', 'list', 'details'],
  albums: ['list', 'artist', 'details'],
  artists: ['grid', 'list'],
} as const;
export type ViewKey = keyof typeof VIEW_CHOICES;
export type LibraryViews = { mixes: string; albums: string; artists: string };

export interface LibraryPrefs {
  sort: PlaylistSort;
  /** Ids of the folders the user opened. Anything not listed is closed. */
  expanded: string[];
  /** Manual order: scope key (see spotifyLibrary.orderScope) -> ordered ids. */
  order: Record<string, string[]>;
  views: LibraryViews;
}

export const LIBRARY_PREFS_KEY = 'antra:library:spotify:v1';
const SORTS: readonly PlaylistSort[] = ['recent', 'alpha', 'manual'];
const MAX_IDS = 5000; // a library has hundreds; this only bounds a corrupt value

type ReadableStorage = Pick<Storage, 'getItem'>;
type WritableStorage = Pick<Storage, 'setItem'>;

export function defaultLibraryPrefs(): LibraryPrefs {
  return { sort: 'recent', expanded: [], order: {}, views: { mixes: 'grid', albums: 'list', artists: 'grid' } };
}

function cleanIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const v of value) {
    if (typeof v === 'string' && v) out.push(v);
    if (out.length >= MAX_IDS) break;
  }
  return out;
}

/** Turn anything JSON.parse produced into a valid LibraryPrefs. */
export function sanitizeLibraryPrefs(raw: unknown): LibraryPrefs {
  const prefs = defaultLibraryPrefs();
  if (!raw || typeof raw !== 'object') return prefs;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.sort === 'string' && (SORTS as readonly string[]).includes(obj.sort)) {
    prefs.sort = obj.sort as PlaylistSort;
  }
  prefs.expanded = [...new Set(cleanIds(obj.expanded))];
  if (obj.order && typeof obj.order === 'object' && !Array.isArray(obj.order)) {
    for (const [scope, ids] of Object.entries(obj.order as Record<string, unknown>)) {
      if (scope === '__proto__') continue;
      const list = cleanIds(ids);
      if (list.length) prefs.order[scope] = list;
    }
  }
  if (obj.views && typeof obj.views === 'object') {
    const views = obj.views as Record<string, unknown>;
    for (const key of Object.keys(VIEW_CHOICES) as ViewKey[]) {
      const value = views[key];
      if (typeof value === 'string' && (VIEW_CHOICES[key] as readonly string[]).includes(value)) {
        prefs.views[key] = value;
      }
    }
  }
  return prefs;
}

export function loadLibraryPrefs(storage?: ReadableStorage): LibraryPrefs {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    const raw = store?.getItem(LIBRARY_PREFS_KEY);
    return raw ? sanitizeLibraryPrefs(JSON.parse(raw)) : defaultLibraryPrefs();
  } catch {
    return defaultLibraryPrefs();
  }
}

export function saveLibraryPrefs(prefs: LibraryPrefs, storage?: WritableStorage): void {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    store?.setItem(LIBRARY_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* storage full or unavailable: the choice just won't survive a restart */
  }
}

// ── Immutable updates (each returns a new object, so Svelte sees the change) ──

export function isExpanded(prefs: LibraryPrefs, folderId: string): boolean {
  return prefs.expanded.includes(folderId);
}

export function toggleExpanded(prefs: LibraryPrefs, folderId: string): LibraryPrefs {
  const expanded = prefs.expanded.includes(folderId)
    ? prefs.expanded.filter((id) => id !== folderId)
    : [...prefs.expanded, folderId];
  return { ...prefs, expanded };
}

export function setSort(prefs: LibraryPrefs, sort: PlaylistSort): LibraryPrefs {
  return SORTS.includes(sort) ? { ...prefs, sort } : prefs;
}

export function setOrder(prefs: LibraryPrefs, scope: string, ids: string[]): LibraryPrefs {
  if (scope === '__proto__') return prefs;
  return { ...prefs, order: { ...prefs.order, [scope]: cleanIds(ids) } };
}

export function setView(prefs: LibraryPrefs, key: ViewKey, value: string): LibraryPrefs {
  if (!(VIEW_CHOICES[key] as readonly string[] | undefined)?.includes(value)) return prefs;
  return { ...prefs, views: { ...prefs.views, [key]: value } };
}
