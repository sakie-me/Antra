<script context="module" lang="ts">
  /** One entry of a flat library section (Your Mixes, Followed Artists). */
  export interface LibraryListItem {
    key: string;
    name: string;
    url: string;
    image_url?: string;
    /** Short line under the name ("42 tracks", "Artist"). */
    subtitle: string;
    /** Details view: type label ("Liked songs", "Mix", ...). */
    kindLabel?: string;
    track_count?: number | null;
    description?: string;
    /** Placeholder glyph when there is no picture. */
    glyph: string;
    /** Round picture (artists). */
    round?: boolean;
    /** Spotify "Liked Songs": heart on the green gradient instead of a picture. */
    liked?: boolean;
    /** Gets the auto-sync button. */
    syncable?: boolean;
    algorithmic?: boolean;
  }
</script>

<script lang="ts">
  /** Flat list and details views for a library section. The grid view stays in
      App.svelte (it shares the Discover tiles), so this only draws 'list' and
      'details'. */
  import { createEventDispatcher } from 'svelte';
  import { t } from './lib/i18n';
  import { thumbFallback } from './lib/thumbFallback';
  import PlaylistSyncButton from './PlaylistSyncButton.svelte';

  export let items: LibraryListItem[] = [];
  export let mode: 'list' | 'details' = 'list';
  export let syncingUrls: Set<string> = new Set();

  const dispatch = createEventDispatcher<{
    open: LibraryListItem;
    toggleSync: LibraryListItem;
  }>();

  // Details columns only exist when at least one item has the data (the same
  // rule as the saved-albums table: no column of dashes).
  $: hasKind = items.some((i) => i.kindLabel);
  $: hasTracks = items.some((i) => i.track_count != null && i.track_count > 0);
  $: hasDescription = items.some((i) => i.description);
  $: columns = ['minmax(0, 2.2fr)']
    .concat(hasKind ? ['minmax(0, 1fr)'] : [])
    .concat(hasTracks ? ['72px'] : [])
    .concat(hasDescription ? ['minmax(0, 2.4fr)'] : [])
    .concat(['auto'])
    .join(' ');
  $: gridStyle = `grid-template-columns: ${columns}`;
  $: anySync = items.some((i) => i.syncable);
</script>

<div class="item-list" class:details={mode === 'details'} role="list">
  {#if mode === 'details'}
    <div class="item-row item-head" style={gridStyle} aria-hidden="true">
      <span>{$t('app.col_name')}</span>
      {#if hasKind}<span>{$t('app.col_type')}</span>{/if}
      {#if hasTracks}<span class="num">{$t('app.col_tracks')}</span>{/if}
      {#if hasDescription}<span>{$t('app.col_description')}</span>{/if}
      <span class="sync-col" class:empty={!anySync}></span>
    </div>
  {/if}
  {#each items as item (item.key)}
    <div class="item-row" style={mode === 'details' ? gridStyle : ''} role="listitem">
      <button class="item-open" on:click={() => dispatch('open', item)} title={item.name}>
        {#if item.liked}
          <span class="item-art item-liked" aria-hidden="true">♥</span>
        {:else if item.image_url}
          <img src={item.image_url} alt="" class="item-art" class:round={item.round} loading="lazy" use:thumbFallback />
        {:else}
          <span class="item-art item-placeholder" class:round={item.round} aria-hidden="true">{item.glyph}</span>
        {/if}
        <span class="item-copy">
          <span class="item-name">{item.name}</span>
          {#if mode === 'list'}<span class="item-sub">{item.subtitle}</span>{/if}
        </span>
      </button>
      {#if mode === 'details'}
        {#if hasKind}<span class="cell dim">{item.kindLabel || ''}</span>{/if}
        {#if hasTracks}<span class="cell dim num">{item.track_count && item.track_count > 0 ? item.track_count : ''}</span>{/if}
        {#if hasDescription}<span class="cell dim clip" title={item.description || ''}>{item.description || ''}</span>{/if}
      {/if}
      <span class="sync-col" class:empty={!anySync}>
        {#if item.syncable}
          <PlaylistSyncButton
            name={item.name}
            syncing={syncingUrls.has(item.url)}
            on:toggleSync={() => dispatch('toggleSync', item)}
          />
        {/if}
      </span>
    </div>
  {/each}
</div>

<style>
  .item-list { display: flex; flex-direction: column; margin-top: 6px; }
  .item-row {
    min-width: 0;
    display: flex;
    align-items: center;
    border-radius: 7px;
  }
  .details .item-row { display: grid; align-items: center; column-gap: 12px; padding-right: 4px; }
  .item-row:not(.item-head):hover { background: oklch(var(--surf-tint-l) var(--tint-c) var(--tint-h) / 0.05); }

  .item-head {
    padding: 4px 8px;
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    opacity: 0.5;
    border-bottom: 1px solid oklch(var(--bord-tint-l) var(--tint-c) var(--tint-h) / 0.12);
    border-radius: 0;
  }

  .item-open {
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
  .item-open:focus-visible { outline: 2px solid var(--accent-color); outline-offset: -2px; }

  .item-art { width: 38px; height: 38px; flex: 0 0 38px; border-radius: 5px; object-fit: cover; }
  .item-art.round { border-radius: 50%; }
  .item-placeholder {
    display: grid;
    place-items: center;
    background: oklch(var(--surf-tint-l) var(--tint-c) var(--tint-h) / 0.07);
    color: oklch(var(--text-tint-l) var(--tint-c) var(--tint-h) / 0.45);
  }
  .item-liked {
    display: grid;
    place-items: center;
    color: #fff;
    font-size: 16px;
    background: linear-gradient(135deg, #4b2cd6, #8fb8d9);
  }

  .item-copy { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
  .item-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
  .item-sub { font-size: 10px; opacity: 0.48; }

  .cell { min-width: 0; font-size: 11px; }
  .dim { opacity: 0.6; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .clip { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sync-col { display: inline-flex; justify-content: flex-end; min-width: 0; }
  .sync-col.empty { display: none; }
  .details .sync-col.empty { display: block; width: 0; }
</style>
