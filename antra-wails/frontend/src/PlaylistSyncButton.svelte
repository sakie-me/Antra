<script lang="ts">
  /** The round auto-sync switch every playlist gets. On: Antra keeps this
      playlist up to date by itself (the existing auto-sync run picks it up).
      Off: it is left alone. Clicking only flips the switch. */
  import { createEventDispatcher } from 'svelte';
  import { t } from './lib/i18n';
  import AutoSyncIcon from './AutoSyncIcon.svelte';

  export let name = '';
  /** Auto-sync is on for this playlist. */
  export let syncing = false;
  /** 'card': overlay on a grid tile. 'row': inline in a list row. */
  export let variant: 'row' | 'card' = 'row';

  const dispatch = createEventDispatcher<{ toggleSync: void }>();

  $: label = syncing ? $t('app.autosync_on_tooltip') : $t('app.autosync_off_tooltip');

  function onClick(event: MouseEvent) {
    event.stopPropagation();
    (event.currentTarget as HTMLElement).blur(); // no focus highlight left behind
    dispatch('toggleSync');
  }
</script>

<span class="sync-buttons" class:card={variant === 'card'} class:pinned={syncing}>
  <button
    type="button"
    class="sync-btn"
    class:active={syncing}
    aria-pressed={syncing}
    title={label}
    aria-label={`${label}: ${name}`}
    on:click={onClick}
  ><AutoSyncIcon size={variant === 'card' ? 12 : 13} /></button>
</span>

<style>
  .sync-buttons { display: inline-flex; align-items: center; flex: none; margin-right: 7px; }

  .sync-btn {
    width: 28px;
    height: 28px;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 1px solid oklch(var(--bord-tint-l) var(--tint-c) var(--tint-h) / 0.2);
    border-radius: 50%;
    background: transparent;
    color: oklch(var(--text-tint-l) var(--tint-c) var(--tint-h) / 0.5);
    cursor: pointer;
    transition: color 0.2s ease, border-color 0.2s ease, background-color 0.2s ease, opacity 0.2s ease;
  }

  /* Hover and "on" both use the theme's accent colour. */
  .sync-btn:hover,
  .sync-btn.active {
    color: var(--accent-color);
    border-color: var(--accent-color);
  }
  .sync-btn.active { background: color-mix(in srgb, var(--accent-color) 14%, transparent); }
  .sync-btn:focus-visible { outline: 2px solid var(--accent-color); outline-offset: 2px; }

  /* On a grid tile: overlay in the corner, shown on hover (or when on). */
  .sync-buttons.card { position: absolute; top: 8px; right: 8px; margin: 0; }
  .card .sync-btn { width: 24px; height: 24px; background: rgba(0, 0, 0, 0.6); opacity: 0; }
  .card.pinned .sync-btn,
  :global(.lib-card:hover) .card .sync-btn,
  .card .sync-btn:focus-visible { opacity: 1; }
</style>
