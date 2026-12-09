<script context="module" lang="ts">
  // Shared by every recursive instance of the component: what is being dragged.
  let dragging: { scope: string; id: string } | null = null;
</script>

<script lang="ts">
  import { createEventDispatcher } from 'svelte';
  import { t } from './lib/i18n';
  import { thumbFallback } from './lib/thumbFallback';
  import MoveButtons from './MoveButtons.svelte';
  import PlaylistSyncButton from './PlaylistSyncButton.svelte';
  import { orderScope } from './spotifyLibrary';
  import type { SpotifyPlaylistFolder as FolderNode, SpotifyPlaylistItem } from './spotifyLibrary';

  /** The sibling folders to draw (already sorted). The top call gets the
      invisible root; recursive calls get a folder's sub-folders. */
  export let folders: FolderNode[] = [];
  /** Id of the folder these `folders` belong to ('' at the top). */
  export let parentId = '';
  /** URLs of the playlists whose auto-sync is on. A Set (not a function) so
      this component re-renders as soon as the parent's set changes. */
  export let syncingUrls: Set<string> = new Set();
  /** Ids of the folders the user opened. A folder not in it is closed. */
  export let expanded: Set<string> = new Set();
  /** Manual order mode: rows get up / down arrows. (Rows can be dragged in any
      mode: dragging one switches to manual, see App.onReorder.) */
  export let manual = false;

  const dispatch = createEventDispatcher<{
    download: string;
    toggleSync: SpotifyPlaylistItem;
    toggleFolder: string;
    reorder: { scope: string; ids: string[] };
  }>();

  let dropTarget = '';

  function move(scope: string, list: Array<{ id: string }>, index: number, delta: number) {
    const to = index + delta;
    if (to < 0 || to >= list.length) return;
    const ids = list.map((item) => item.id);
    [ids[index], ids[to]] = [ids[to], ids[index]];
    dispatch('reorder', { scope, ids });
  }

  function onDragStart(event: DragEvent, scope: string, id: string) {
    dragging = { scope, id };
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', id); // some webviews refuse to start a drag without data
    }
  }

  function onDragOver(event: DragEvent, scope: string, id: string) {
    if (!dragging || dragging.scope !== scope || dragging.id === id) return;
    event.preventDefault(); // marks this row as a valid drop target
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    dropTarget = `${scope}\n${id}`;
  }

  function onDrop(event: DragEvent, scope: string, list: Array<{ id: string }>, id: string) {
    if (!dragging || dragging.scope !== scope) return;
    event.preventDefault();
    const from = list.findIndex((item) => item.id === dragging!.id);
    const to = list.findIndex((item) => item.id === id);
    if (from >= 0 && to >= 0 && from !== to) {
      const ids = list.map((item) => item.id);
      const [moved] = ids.splice(from, 1);
      ids.splice(to, 0, moved); // lands where the target was
      dispatch('reorder', { scope, ids });
    }
    onDragEnd();
  }

  function onDragEnd() {
    dragging = null;
    dropTarget = '';
  }
</script>

{#each folders as folder, folderIndex (folder.id)}
  {@const open = !folder.id || expanded.has(folder.id)}
  {@const folderScope = orderScope(parentId, 'folders')}
  {@const playlistScope = orderScope(folder.id, 'playlists')}
  <!-- The invisible root has an empty id; a real folder always has one,
       even when Spotify gave it no name. -->
  <section class:spotify-folder={Boolean(folder.id)}>
    {#if folder.id}
      <div
        class="spotify-folder-bar"
        class:dragging-over={dropTarget === `${folderScope}\n${folder.id}`}
        draggable="true"
        on:dragstart={(e) => onDragStart(e, folderScope, folder.id)}
        on:dragover={(e) => onDragOver(e, folderScope, folder.id)}
        on:drop={(e) => onDrop(e, folderScope, folders, folder.id)}
        on:dragend={onDragEnd}
      >
        <button class="spotify-folder-heading" on:click={() => dispatch('toggleFolder', folder.id)} aria-expanded={open}>
          <span class="spotify-folder-chevron" aria-hidden="true">{open ? '▾' : '▸'}</span>
          <span class="spotify-folder-icon" aria-hidden="true">📁</span>
          <span class="spotify-folder-name">{folder.name || $t('app.unnamed_folder')}</span>
          <span class="spotify-folder-count">{folder.playlist_count}</span>
        </button>
        {#if manual}
          <MoveButtons
            index={folderIndex}
            count={folders.length}
            label={folder.name || $t('app.unnamed_folder')}
            on:move={(e) => move(folderScope, folders, folderIndex, e.detail)}
          />
        {/if}
      </div>
    {/if}
    {#if open}
      <div class:spotify-folder-content={Boolean(folder.id)}>
        <!-- Folders always come first, then the playlists of this folder. -->
        {#if folder.children.length}
          <svelte:self
            folders={folder.children}
            parentId={folder.id}
            {syncingUrls}
            {expanded}
            {manual}
            on:download
            on:toggleSync
            on:toggleFolder
            on:reorder
          />
        {/if}
        {#if folder.playlists.length}
          <div class="spotify-playlist-list">
            {#each folder.playlists as playlist, playlistIndex (playlist.id)}
              {@const syncing = syncingUrls.has(playlist.url)}
              <div
                class="spotify-playlist-row"
                class:dragging-over={dropTarget === `${playlistScope}\n${playlist.id}`}
                draggable="true"
                on:dragstart={(e) => onDragStart(e, playlistScope, playlist.id)}
                on:dragover={(e) => onDragOver(e, playlistScope, playlist.id)}
                on:drop={(e) => onDrop(e, playlistScope, folder.playlists, playlist.id)}
                on:dragend={onDragEnd}
              >
                <button class="spotify-playlist-open" on:click={() => dispatch('download', playlist.url)} title={playlist.name}>
                  {#if playlist.image_url}
                    <img src={playlist.image_url} alt="" class="spotify-playlist-art" loading="lazy" draggable="false" use:thumbFallback />
                  {:else}
                    <span class="spotify-playlist-art spotify-playlist-placeholder">♫</span>
                  {/if}
                  <span class="spotify-playlist-copy">
                    <span class="spotify-playlist-name">{playlist.name}</span>
                    <span class="spotify-playlist-meta">{playlist.track_count > 0 ? $t('common.n_tracks', { count: playlist.track_count }) : $t('discover.playlist')}</span>
                  </span>
                </button>
                {#if manual}
                  <MoveButtons
                    index={playlistIndex}
                    count={folder.playlists.length}
                    label={playlist.name}
                    on:move={(e) => move(playlistScope, folder.playlists, playlistIndex, e.detail)}
                  />
                {/if}
                <PlaylistSyncButton
                  name={playlist.name}
                  syncing={syncing}
                  on:toggleSync={() => dispatch('toggleSync', playlist)}
                />
              </div>
            {/each}
          </div>
        {/if}
      </div>
    {/if}
  </section>
{/each}

<style>
  .spotify-folder {
    margin-left: 8px;
    padding-left: 12px;
    border-left: 1px solid oklch(var(--bord-tint-l) var(--tint-c) var(--tint-h) / 0.15);
  }

  .spotify-folder + .spotify-folder { margin-top: 4px; }

  .spotify-folder-bar { display: flex; align-items: center; border-radius: 7px; }
  .spotify-folder-heading {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 9px 10px;
    border: 0;
    border-radius: 7px;
    background: transparent;
    color: inherit;
    text-align: left;
    cursor: pointer;
  }

  .spotify-folder-heading:hover { background: oklch(var(--surf-tint-l) var(--tint-c) var(--tint-h) / 0.06); }
  .spotify-folder-chevron { width: 12px; opacity: 0.55; }
  .spotify-folder-icon { font-size: 15px; }
  .spotify-folder-name { flex: 1; min-width: 0; font-size: 13px; font-weight: 650; }
  .spotify-folder-count { font-size: 11px; opacity: 0.45; }
  .spotify-folder-content { display: flex; flex-direction: column; gap: 4px; }

  .spotify-playlist-list { display: flex; flex-direction: column; }
  .spotify-playlist-row {
    min-width: 0;
    display: flex;
    align-items: center;
    border-radius: 7px;
  }
  .spotify-playlist-row:hover { background: oklch(var(--surf-tint-l) var(--tint-c) var(--tint-h) / 0.05); }
  .dragging-over { box-shadow: 0 -2px 0 var(--accent-color); }
  .spotify-playlist-open {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 5px 8px;
    border: 0;
    background: transparent;
    color: inherit;
    text-align: left;
    cursor: pointer;
  }
  .spotify-playlist-art {
    width: 38px;
    height: 38px;
    flex: 0 0 38px;
    border-radius: 5px;
    object-fit: cover;
  }
  .spotify-playlist-placeholder {
    display: grid;
    place-items: center;
    background: oklch(var(--surf-tint-l) var(--tint-c) var(--tint-h) / 0.07);
    color: oklch(var(--text-tint-l) var(--tint-c) var(--tint-h) / 0.45);
  }
  .spotify-playlist-copy { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
  .spotify-playlist-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
  .spotify-playlist-meta { font-size: 10px; opacity: 0.48; }
  .spotify-folder-heading:focus-visible,
  .spotify-playlist-open:focus-visible { outline: 2px solid var(--accent-color); outline-offset: -2px; }
</style>
