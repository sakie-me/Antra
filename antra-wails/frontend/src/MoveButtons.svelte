<script lang="ts">
  /** Up / down arrows used by the manual playlist order. They are the
      keyboard- and touch-friendly twin of drag and drop. */
  import { createEventDispatcher } from 'svelte';
  import { t } from './lib/i18n';

  export let index = 0;
  export let count = 1;
  /** Name of the item being moved, for the accessible label. */
  export let label = '';

  const dispatch = createEventDispatcher<{ move: number }>();
</script>

<span class="move-buttons">
  <button
    type="button"
    class="move-btn"
    disabled={index <= 0}
    on:click|stopPropagation={() => dispatch('move', -1)}
    title={$t('app.move_up')}
    aria-label={`${$t('app.move_up')}: ${label}`}
  >
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6" /></svg>
  </button>
  <button
    type="button"
    class="move-btn"
    disabled={index >= count - 1}
    on:click|stopPropagation={() => dispatch('move', 1)}
    title={$t('app.move_down')}
    aria-label={`${$t('app.move_down')}: ${label}`}
  >
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
  </button>
</span>

<style>
  .move-buttons { display: inline-flex; flex: none; margin: 0 4px; }
  .move-btn {
    width: 22px;
    height: 22px;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 0;
    border-radius: 5px;
    background: transparent;
    color: oklch(var(--text-tint-l) var(--tint-c) var(--tint-h) / 0.55);
    cursor: pointer;
  }
  .move-btn:hover:not(:disabled) { color: var(--accent-color); background: oklch(var(--surf-tint-l) var(--tint-c) var(--tint-h) / 0.08); }
  .move-btn:disabled { opacity: 0.2; cursor: default; }
  .move-btn:focus-visible { outline: 2px solid var(--accent-color); outline-offset: -2px; }
</style>
