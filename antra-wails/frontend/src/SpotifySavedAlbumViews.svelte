<script lang="ts">
  import { createEventDispatcher } from 'svelte';
  import { t } from './lib/i18n';
  import { thumbFallback } from './lib/thumbFallback';
  import {
    groupAlbumsByArtist,
    type SpotifyAlbumItem,
    type SpotifyFollowedArtist,
  } from './spotifyLibrary';

  export let albums: SpotifyAlbumItem[] = [];
  export let followedArtists: SpotifyFollowedArtist[] = [];
  export let mode: 'list' | 'artist' | 'details' = 'list';

  const dispatch = createEventDispatcher<{ download: string }>();
  let collapsedArtists = new Set<string>();

  $: artistGroups = mode === 'artist'
    ? groupAlbumsByArtist(albums, followedArtists, $t('app.unknown_artist'))
    : [];

  function toggleArtist(key: string) {
    const next = new Set(collapsedArtists);
    if (next.has(key)) next.delete(key); else next.add(key);
    collapsedArtists = next;
  }

  function download(album: SpotifyAlbumItem) { dispatch('download', album.url); }

  // Spotify's type is a lower-case code; the labels are translated, anything
  // unexpected is shown as-is (capitalised) rather than hidden.
  const TYPE_KEYS: Record<string, string> = {
    album: 'app.album_type_album',
    single: 'app.album_type_single',
    ep: 'app.album_type_ep',
    compilation: 'app.album_type_compilation',
  };
  function typeLabel(type: string | null | undefined, tt: (key: string) => string): string {
    if (!type) return '-';
    const key = TYPE_KEYS[type];
    return key ? tt(key) : type.charAt(0).toUpperCase() + type.slice(1);
  }

  function addedLabel(iso: string | null | undefined): string {
    if (!iso) return '-';
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? '-' : d.toLocaleDateString();
  }

  function initial(name: string): string {
    return (name.trim().charAt(0) || '?').toUpperCase();
  }

  // Under an artist the artist is redundant: show year and a non-default type.
  function artistRowMeta(album: SpotifyAlbumItem, tt: (key: string) => string): string {
    const parts: string[] = [];
    if (album.year) parts.push(String(album.year));
    if (album.album_type && album.album_type !== 'album') parts.push(typeLabel(album.album_type, tt));
    return parts.join(' · ');
  }

  // Details table: only columns that have data are shown. Year / track count /
  // date added are not sent by Spotify for every account, and a column full of
  // dashes is noise.
  $: showYear = albums.some((a) => a.year);
  $: showTracks = albums.some((a) => typeof a.track_count === 'number');
  $: showAdded = albums.some((a) => a.added_at);
  $: columns = [
    { css: 'minmax(220px, 2fr)', min: 220 },
    { css: 'minmax(150px, 1.4fr)', min: 150 },
    { css: '110px', min: 110 },
    ...(showYear ? [{ css: '70px', min: 70 }] : []),
    ...(showTracks ? [{ css: '70px', min: 70 }] : []),
    ...(showAdded ? [{ css: '110px', min: 110 }] : []),
  ];
  $: gridStyle = `grid-template-columns: ${columns.map((c) => c.css).join(' ')}; min-width: ${
    columns.reduce((sum, c) => sum + c.min, 0) + (columns.length - 1) * 12 + 24
  }px`;
</script>

{#if mode === 'artist'}
  <div class="album-artist-tree">
    {#each artistGroups as group (group.key)}
      <section class="album-artist-group">
        <button
          class="album-artist-heading"
          on:click={() => toggleArtist(group.key)}
          aria-expanded={!collapsedArtists.has(group.key)}
        >
          <span class="album-chevron" aria-hidden="true">{collapsedArtists.has(group.key) ? '▸' : '▾'}</span>
          {#if group.image_url}
            <img class="album-artist-avatar" src={group.image_url} alt="" loading="lazy" use:thumbFallback />
          {:else}
            <span class="album-artist-avatar album-artist-initial" aria-hidden="true">{initial(group.name)}</span>
          {/if}
          <strong>{group.name}</strong><small>{group.albums.length}</small>
        </button>
        {#if !collapsedArtists.has(group.key)}
          <div class="album-artist-items">
            {#each group.albums as album (album.id)}
              {@const meta = artistRowMeta(album, $t)}
              <button class="album-list-row" on:click={() => download(album)} title={album.name}>
                {#if album.image_url}<img class="album-thumb" src={album.image_url} alt="" loading="lazy" use:thumbFallback />{:else}<span class="album-list-placeholder">♫</span>{/if}
                <span class="album-list-copy"><strong>{album.name}</strong>{#if meta}<small>{meta}</small>{/if}</span>
              </button>
            {/each}
          </div>
        {/if}
      </section>
    {/each}
  </div>
{:else if mode === 'details'}
  <div class="album-details-table">
    <div class="album-details-head" style={gridStyle} aria-hidden="true">
      <span>{$t('app.col_album')}</span>
      <span>{$t('app.col_artist')}</span>
      <span>{$t('app.col_type')}</span>
      {#if showYear}<span>{$t('app.col_year')}</span>{/if}
      {#if showTracks}<span>{$t('app.col_tracks')}</span>{/if}
      {#if showAdded}<span>{$t('app.col_added')}</span>{/if}
    </div>
    {#each albums as album (album.id)}
      <button class="album-details-row" style={gridStyle} on:click={() => download(album)} title={album.name}>
        <span class="album-details-name">{#if album.image_url}<img class="album-thumb" src={album.image_url} alt="" loading="lazy" use:thumbFallback />{:else}<span class="album-list-placeholder">♫</span>{/if}<strong>{album.name}</strong></span>
        <span>{album.artists || '-'}</span>
        <span>{typeLabel(album.album_type, $t)}</span>
        {#if showYear}<span>{album.year || '-'}</span>{/if}
        {#if showTracks}<span>{album.track_count ?? '-'}</span>{/if}
        {#if showAdded}<span>{addedLabel(album.added_at)}</span>{/if}
      </button>
    {/each}
  </div>
{:else}
  <div class="album-list-view">
    {#each albums as album (album.id)}
      <button class="album-list-row" on:click={() => download(album)} title={album.name}>
        {#if album.image_url}<img class="album-thumb" src={album.image_url} alt="" loading="lazy" use:thumbFallback />{:else}<span class="album-list-placeholder">♫</span>{/if}
        <span class="album-list-copy"><strong>{album.name}</strong><small>{album.artists || ''}{album.year ? ` · ${album.year}` : ''}</small></span>
      </button>
    {/each}
  </div>
{/if}

<style>
  .album-list-view, .album-artist-items { display: flex; flex-direction: column; }
  .album-list-row, .album-details-row { width: 100%; display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 6px 12px; border: 0; border-bottom: 1px solid oklch(var(--bord-tint-l) var(--tint-c) var(--tint-h) / 0.08); background: transparent; color: inherit; text-align: left; cursor: pointer; }
  .album-list-row:hover, .album-details-row:hover { background: oklch(var(--surf-tint-l) var(--tint-c) var(--tint-h) / 0.05); }
  .album-list-row:focus-visible, .album-details-row:focus-visible, .album-artist-heading:focus-visible { outline: 2px solid var(--accent-color); outline-offset: -2px; }
  .album-thumb, .album-list-placeholder { width: 36px; height: 36px; flex: 0 0 36px; border-radius: 4px; object-fit: cover; }
  .album-list-placeholder { display: inline-grid; place-items: center; background: oklch(var(--surf-tint-l) var(--tint-c) var(--tint-h) / 0.07); color: oklch(var(--text-tint-l) var(--tint-c) var(--tint-h) / 0.45); }
  .album-list-copy { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
  .album-list-copy strong, .album-details-name strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; font-weight: 550; }
  .album-list-copy small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 10px; opacity: .52; }

  .album-artist-group { border-bottom: 1px solid oklch(var(--bord-tint-l) var(--tint-c) var(--tint-h) / 0.12); }
  .album-artist-heading { display: flex; align-items: center; gap: 10px; width: 100%; padding: 10px 12px; border: 0; background: transparent; color: inherit; text-align: left; cursor: pointer; }
  .album-artist-heading:hover { background: oklch(var(--surf-tint-l) var(--tint-c) var(--tint-h) / 0.04); }
  .album-chevron { width: 12px; opacity: .55; }
  .album-artist-heading strong { font-size: 12px; }
  .album-artist-heading small { padding: 2px 7px; border-radius: 99px; background: oklch(var(--surf-tint-l) var(--tint-c) var(--tint-h) / 0.1); opacity: .65; }
  .album-artist-avatar { width: 34px; height: 34px; flex: 0 0 34px; border-radius: 50%; object-fit: cover; }
  .album-artist-initial { display: inline-grid; place-items: center; font-size: 14px; font-weight: 650; background: oklch(var(--surf-tint-l) var(--tint-c) var(--tint-h) / 0.1); color: oklch(var(--text-tint-l) var(--tint-c) var(--tint-h) / 0.6); }
  .album-artist-items { margin-left: 28px; border-left: 1px solid oklch(var(--bord-tint-l) var(--tint-c) var(--tint-h) / 0.12); }

  .album-details-table { width: 100%; overflow-x: auto; }
  .album-details-head, .album-details-row { display: grid; align-items: center; gap: 12px; }
  .album-details-head { padding: 8px 12px; font-size: 10px; text-transform: uppercase; letter-spacing: .06em; opacity: .48; }
  .album-details-row { min-height: 56px; font-size: 11px; }
  .album-details-row > span:not(:first-child) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; opacity: .72; }
  .album-details-name { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .album-details-name .album-thumb, .album-details-name .album-list-placeholder { width: 40px; height: 40px; flex-basis: 40px; }
</style>
