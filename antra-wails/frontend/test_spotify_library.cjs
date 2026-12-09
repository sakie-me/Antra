/*
 * Spotify "My Library" display helpers: tests.
 *
 * Drives the SHIPPED src/spotifyLibrary.ts (compiled with the esbuild Vite
 * already ships), never a re-implementation:
 *   1  buildSpotifyPlaylistTree: root, nesting, same-name folders, unnamed
 *      folders, counts, empty input
 *   2  groupAlbumsByArtist: artist names containing commas, same name with
 *      different ids, "constructor" / "__proto__" artists, photo vs cover,
 *      ordering, unknown artist
 *   3  wiring: the playlist tree gets a Set (not a function) and App.svelte no
 *      longer carries hardcoded view labels
 *
 * Run: node test_spotify_library.cjs      (from antra-wails/frontend)
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const esbuild = require('esbuild');

const SRC = path.join(__dirname, 'src');
let pass = 0;
const failures = [];
function ok(cond, label) { if (cond) pass++; else failures.push(label); }
function eq(got, want, label) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) pass++; else failures.push(`${label}\n      got:  ${g}\n      want: ${w}`);
}

function load(file) {
  const js = esbuild.transformSync(fs.readFileSync(file, 'utf8'), { loader: 'ts', format: 'cjs' }).code;
  const mod = { exports: {} };
  const sandbox = { console, module: mod, exports: mod.exports };
  vm.createContext(sandbox);
  vm.runInContext(js, sandbox);
  return mod.exports;
}
const L = load(process.env.LIB_SRC || path.join(SRC, 'spotifyLibrary.ts'));
if (typeof L.buildSpotifyPlaylistTree !== 'function' || typeof L.groupAlbumsByArtist !== 'function') {
  console.error('FATAL: spotifyLibrary.ts did not load'); process.exit(1);
}

/* 1 ── playlist tree ───────────────────────────────────────────────────── */
const pl = (id, folder_path) => ({ id, name: 'P' + id, url: 'u' + id, track_count: 1, owner_id: 'me', is_algorithmic: false, folder_path });
const F1 = { id: 'spotify:user:me:folder:A', name: 'Rock' };
const F2 = { id: 'spotify:user:me:folder:B', name: 'Rock' }; // same name, other folder
const SUB = { id: 'spotify:user:me:folder:C', name: 'Live' };

let tree = L.buildSpotifyPlaylistTree([]);
eq(tree.length, 1, 'tree: empty input still has the single root');
eq(tree[0].id, '', 'tree: root id is empty');
eq(tree[0].playlist_count, 0, 'tree: empty count');

tree = L.buildSpotifyPlaylistTree([pl('1'), pl('2', []), pl('3', [F1]), pl('4', [F1, SUB]), pl('5', [F2])]);
const root = tree[0];
eq(root.playlists.map((p) => p.id), ['1', '2'], 'tree: root-level playlists (no path / empty path)');
eq(root.children.length, 2, 'tree: two same-name folders stay two folders (keyed by id)');
eq(root.children.map((f) => f.name), ['Rock', 'Rock'], 'tree: both named Rock');
eq(root.children[0].playlists.map((p) => p.id), ['3'], 'tree: folder A own playlists');
eq(root.children[0].children[0].name, 'Live', 'tree: nested folder');
eq(root.children[0].children[0].playlists.map((p) => p.id), ['4'], 'tree: nested playlists');
eq(root.children[0].playlist_count, 2, 'tree: folder count includes sub-folders');
eq(root.playlist_count, 5, 'tree: root count');
eq(root.children[1].path, [F2.id], 'tree: path is made of ids');

tree = L.buildSpotifyPlaylistTree([pl('1', [{ id: 'spotify:user:me:folder:Z', name: '' }])]);
eq(tree[0].children[0].name, '', 'tree: unnamed folder keeps an empty name (UI translates it)');
ok(tree[0].children[0].id !== '', 'tree: unnamed folder is still a real folder (id set)');

/* 2 ── albums by artist ────────────────────────────────────────────────── */
const al = (id, name, artist_list, extra = {}) => ({
  id, name, url: 'u' + id, image_url: 'img' + id,
  artists: (artist_list || []).map((a) => a.name).join(', '), artist_list, ...extra,
});
const TYLER = { id: 'T', name: 'Tyler, The Creator' };
const EARTH = { id: 'E', name: 'Earth, Wind & Fire' };

let g = L.groupAlbumsByArtist([al('1', 'Igor', [TYLER]), al('2', 'Flower Boy', [TYLER]), al('3', 'Shining Star', [EARTH])]);
eq(g.map((x) => x.name), ['Earth, Wind & Fire', 'Tyler, The Creator'], 'albums: names with commas stay whole');
eq(g[1].albums.map((a) => a.name), ['Flower Boy', 'Igor'], 'albums: same year/none sorted by name');

g = L.groupAlbumsByArtist([al('1', 'B', [TYLER], { year: 2019 }), al('2', 'A', [TYLER], { year: 2017 }), al('3', 'C', [TYLER])]);
eq(g[0].albums.map((a) => a.name), ['A', 'B', 'C'], 'albums: by year, undated last');

g = L.groupAlbumsByArtist([al('1', 'X', [{ id: 'a1', name: 'Nico' }]), al('2', 'Y', [{ id: 'a2', name: 'Nico' }])]);
eq(g.length, 2, 'albums: two artists with the same name but different ids stay apart');

g = L.groupAlbumsByArtist([al('1', 'X', [{ id: 'k1', name: 'constructor' }]), al('2', 'Y', [{ id: 'k2', name: '__proto__' }]), al('3', 'Z', [{ id: 'k3', name: 'toString' }])]);
eq(g.map((x) => x.name), ['__proto__', 'constructor', 'toString'], 'albums: constructor / __proto__ / toString artists do not break grouping');
eq(g.map((x) => x.albums.length), [1, 1, 1], 'albums: each of those got its album');
g = L.groupAlbumsByArtist([al('1', 'X', undefined, { artists: 'constructor' }), al('2', 'Y', undefined, { artists: 'Constructor' })]);
eq(g.length, 1, 'albums: without ids, grouped by case-insensitive name');

g = L.groupAlbumsByArtist([al('1', 'X', [{ id: 'f1', name: 'Ado' }]), al('2', 'Y', [{ id: 'n1', name: 'Zed' }])], [{ id: 'f1', name: 'Ado', image_url: 'photo-ado' }]);
eq(g[0].image_url, 'photo-ado', 'albums: followed artist uses their photo');
eq(g[1].image_url, 'img2', 'albums: other artist falls back to an album cover');

g = L.groupAlbumsByArtist([{ id: '1', name: 'NoArtist', url: 'u1' }, al('2', 'A', [{ id: 'q', name: 'Zzz' }])], [], 'Unknown artist');
eq(g.map((x) => x.name), ['Zzz', 'Unknown artist'], 'albums: unknown artist group is last');
g = L.groupAlbumsByArtist([]);
eq(g, [], 'albums: empty input');

/* 2b ── playlist ordering ──────────────────────────────────────────────── */
const P = load(path.join(SRC, 'lib', 'libraryPrefs.ts'));
const names = (list) => list.map((x) => x.name || x.id);
const fol = (id, name, playlists = [], children = []) => ({ id, name, path: [id], playlists, children, playlist_count: 0 });
const pp = (id, name) => ({ id, name, url: 'u' + id, track_count: 1, owner_id: 'me', is_algorithmic: false });
const sample = () => [fol('', '', [pp('p3', 'charlie'), pp('p1', 'Alpha'), pp('p2', 'bravo')], [
  fol('fz', 'Zeta', [pp('z2', 'two'), pp('z1', 'one')]),
  fol('fx', ''),                       // unnamed folder
  fol('fa', 'alpha folder'),
])];

let before = JSON.stringify(sample());
let src = sample();
let out = L.sortPlaylistTree(src, 'recent');
eq(names(out[0].playlists), ['charlie', 'Alpha', 'bravo'], 'order recent: Spotify order untouched (playlists)');
eq(names(out[0].children), ['Zeta', 'fx', 'alpha folder'], 'order recent: Spotify order untouched (folders)');

out = L.sortPlaylistTree(src, 'alpha');
eq(names(out[0].playlists), ['Alpha', 'bravo', 'charlie'], 'order alpha: case-insensitive A to Z');
eq(names(out[0].children), ['alpha folder', 'Zeta', 'fx'], 'order alpha: folders sorted too, unnamed folder last');
eq(names(out[0].children[1].playlists), ['one', 'two'], 'order alpha: nested playlists sorted');
eq(JSON.stringify(src), before, 'order: input tree is never mutated');

const saved = { [L.orderScope('', 'playlists')]: ['p2', 'p3', 'p1'], [L.orderScope('', 'folders')]: ['fa', 'fz'] };
out = L.sortPlaylistTree(src, 'manual', saved);
eq(names(out[0].playlists), ['bravo', 'charlie', 'Alpha'], 'order manual: saved order applied');
eq(names(out[0].children), ['fx', 'alpha folder', 'Zeta'], 'order manual: a folder never seen goes first, the rest follow the saved order');
out = L.sortPlaylistTree(src, 'manual', {});
eq(names(out[0].playlists), ['charlie', 'Alpha', 'bravo'], 'order manual: nothing saved yet = Spotify order');
out = L.sortPlaylistTree(src, 'manual', { [L.orderScope('', 'playlists')]: ['gone', 'p1'] });
eq(names(out[0].playlists), ['charlie', 'bravo', 'Alpha'], 'order manual: ids that no longer exist are ignored, new ones come first');
ok(L.orderScope('a', 'folders') !== L.orderScope('a', 'playlists'), 'order: folders and playlists of one folder have separate scopes');

/* 2c ── remembered display choices ─────────────────────────────────────── */
const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, v); }, _m: m }; };
let prefs = P.loadLibraryPrefs(mem());
eq(prefs, { sort: 'recent', expanded: [], order: {}, views: { mixes: 'grid', albums: 'list', artists: 'grid' } }, 'prefs: defaults (everything closed, recent first)');
eq(P.isExpanded(prefs, 'f1'), false, 'prefs: an unseen folder is closed');

let store = mem();
prefs = P.toggleExpanded(prefs, 'f1');
prefs = P.setSort(prefs, 'manual');
prefs = P.setOrder(prefs, 'x|playlists', ['b', 'a']);
P.saveLibraryPrefs(prefs, store);
const again = P.loadLibraryPrefs(store);
eq(again, { sort: 'manual', expanded: ['f1'], order: { 'x|playlists': ['b', 'a'] }, views: { mixes: 'grid', albums: 'list', artists: 'grid' } }, 'prefs: survive a save / load round trip');
eq(P.isExpanded(again, 'f1') && !P.isExpanded(again, 'f2'), true, 'prefs: only the opened folder is open after reload');
eq(P.toggleExpanded(again, 'f1').expanded, [], 'prefs: toggling twice closes again');
const frozen = JSON.stringify(again); P.toggleExpanded(again, 'f9'); P.setSort(again, 'alpha');
eq(JSON.stringify(again), frozen, 'prefs: updates never mutate the previous value');
eq(P.setSort(again, 'nonsense').sort, 'manual', 'prefs: an unknown sort mode is refused');

const bad = mem(); bad._m.set(P.LIBRARY_PREFS_KEY, '{not json');
eq(P.loadLibraryPrefs(bad).sort, 'recent', 'prefs: corrupt JSON falls back to defaults');
const weird = mem(); weird._m.set(P.LIBRARY_PREFS_KEY, JSON.stringify({ sort: 'sideways', expanded: ['a', 'a', 3, null, ''], order: { ok: ['x', 7], '__proto__': ['evil'], empty: [], arr: 5 } }));
const w = P.loadLibraryPrefs(weird);
eq(w.sort, 'recent', 'prefs: invalid sort ignored');
eq(w.expanded, ['a'], 'prefs: expanded is de-duplicated and keeps strings only');
eq(Object.keys(w.order), ['ok'], 'prefs: order keeps only valid non-empty lists (no __proto__)');
eq({}.evil, undefined, 'prefs: nothing leaked onto Object.prototype');
let threw = false;
try { P.saveLibraryPrefs(prefs, { setItem() { throw new Error('quota'); } }); P.loadLibraryPrefs({ getItem() { throw new Error('denied'); } }); } catch (e) { threw = true; }
eq(threw, false, 'prefs: a failing storage never throws');

/* snapshotOrder + views ─────────────────────────────────────────────── */
const snapTree = sortPlaylistTreeForSnap();
function sortPlaylistTreeForSnap() { return L.sortPlaylistTree(sample(), 'alpha', {}); }
const snap = L.snapshotOrder(snapTree);
eq(snap[L.orderScope('', 'playlists')], ['p1', 'p2', 'p3'], 'snapshot: root playlists as shown (alphabetical)');
// switching to manual from alpha must not move anything
eq(names(L.sortPlaylistTree(sample(), 'manual', snap)[0].playlists), names(snapTree[0].playlists), 'snapshot: manual starts exactly from the order on screen');
ok(!(L.orderScope('', 'folders') in L.snapshotOrder([fol('', '', [pp('x', 'x')], [])])), 'snapshot: no empty entry for a folder without sub-folders');
eq(P.defaultLibraryPrefs().views, { mixes: 'grid', albums: 'list', artists: 'grid' }, 'views: defaults');
const v1 = P.setView(P.defaultLibraryPrefs(), 'mixes', 'details');
eq(v1.views.mixes, 'details', 'views: a valid choice is kept');
eq(P.setView(v1, 'mixes', 'carousel'), v1, 'views: an unknown value is refused');
eq(P.setView(v1, 'nope', 'list'), v1, 'views: an unknown section is refused');
eq(P.setView(v1, 'artists', 'details'), v1, 'views: artists have no details view');
const vm1 = mem(); P.saveLibraryPrefs(v1, vm1);
eq(P.loadLibraryPrefs(vm1).views.mixes, 'details', 'views: survive a restart');
const vbad = mem(); vbad._m.set(P.LIBRARY_PREFS_KEY, JSON.stringify({ views: { mixes: 'x', albums: 'artist', artists: 7 } }));
eq(P.loadLibraryPrefs(vbad).views, { mixes: 'grid', albums: 'artist', artists: 'grid' }, 'views: corrupt entries fall back one by one');

/* 3 ── wiring ──────────────────────────────────────────────────────────── */
const app = fs.readFileSync(path.join(SRC, 'App.svelte'), 'utf8');
ok(/<SpotifyPlaylistFolder[^>]*\{syncingUrls\}/s.test(app), 'wiring: playlist tree receives the syncingUrls Set');
ok(!/<SpotifyPlaylistFolder[^>]*\{isPlaylistSyncing\}/s.test(app), 'wiring: no function prop that would go stale');
ok(!/>(Liste|Artiste|Détails)</.test(app), 'wiring: view labels are translated, not hardcoded');
ok(/<SpotifySavedAlbumViews[^>]*followedArtists=/s.test(app), 'wiring: album views get the followed artists (photos)');
ok(/<SpotifyPlaylistFolder[^>]*expanded=\{expandedFolders\}/s.test(app), 'wiring: the tree gets the remembered open folders');
ok(/on:toggleFolder=\{[^}]*toggleExpanded/s.test(app) && /on:reorder=\{[^}]*onReorder/s.test(app) && /setOrder\(base/.test(app), 'wiring: opening a folder and reordering are saved');
ok(/folders=\{sortedPlaylistTree\}/.test(app), 'wiring: the tree shown is the sorted one');
ok(!/>↺</.test(app), 'wiring: no text arrow left, every refresh button uses the shared icon');
const nRefresh = (app.match(/<RefreshIcon /g) || []).length;
eq(nRefresh, 2, 'wiring: the 2 library header refresh buttons use RefreshIcon (per-playlist ones live in PlaylistSyncButtons)');
ok(!/class="lib-sync-pill"/.test(app), 'wiring: the old single round sync pill is gone');
eq((app.match(/<PlaylistSyncButton\b/g) || []).length, 2, 'wiring: both grid tiles (Liked Songs, mixes) use the sync button');
ok(!/RunAutoSyncPlaylist|refreshPlaylistNow|syncPlaylistNow|on:refresh/.test(app), 'wiring: the sync button only toggles auto-sync (no extra sync action)');
ok(/on:reorder=\{[^}]*onReorder\(/s.test(app), 'wiring: a drag goes through onReorder (switches to manual)');
ok(/function togglePlaylistSync[\s\S]*?sync_enabled: !list\[idx\]\.sync_enabled[\s\S]*?SaveConfig\(config\);/.test(app) && !/async function togglePlaylistSync/.test(app), 'wiring: togglePlaylistSync is unchanged from upstream');
ok(/spotifyLibraryLoading && !spotifyLibrary/.test(app), 'wiring: a refresh keeps the library on screen (full-page loader only on first load)');
ok(!/disabled=\{spotifyLibraryLoading\}/.test(app) && !/disabled=\{appleLibraryLoading\}/.test(app), 'wiring: header refresh buttons are not dimmed while busy');
ok(/<SpotifyItemList[^>]*items=\{mixItems\}/s.test(app) && /<SpotifyItemList[^>]*items=\{artistItems\}/s.test(app), 'wiring: mixes and artists have list views');
ok(!/let savedAlbumsView/.test(app) && /chooseView\('albums'/.test(app), 'wiring: the album view choice is remembered, not a throwaway variable');
const folderSrc = fs.readFileSync(path.join(SRC, 'SpotifyPlaylistFolder.svelte'), 'utf8');
ok(folderSrc.indexOf('svelte:self') < folderSrc.indexOf('spotify-playlist-list'), 'markup: sub-folders are drawn before the playlists of a folder');
ok(/draggable="true"/.test(folderSrc) && !/draggable=\{manual\}/.test(folderSrc), 'markup: rows can be dragged in any mode');
const nImgs = (app.match(/class="discovery-artwork"/g) || []).length;
const nGuard = (app.match(/class="discovery-artwork" loading="lazy" use:thumbFallback/g) || []).length;
eq(nGuard, nImgs, 'wiring: every discovery cover has the broken-image fallback');

if (failures.length) {
  console.error(`FAIL: ${failures.length} failed, ${pass} passed`);
  for (const f of failures) console.error('  - ' + f);
  process.exit(1);
}
console.log(`PASS: ${pass} checks`);
