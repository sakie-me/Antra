<script lang="ts">
  /** The buttons at the top of the window. "original" keeps the emoji the app
      always had; "linework" draws the same seven in one stroke style that takes
      the colour of the theme (and, being plain SVG, costs less than emoji
      glyphs, which come from a colour font). */
  export let name: 'downloads' | 'history' | 'analyzer' | 'availability' | 'themes' | 'folder' | 'settings';
  export let pack: string | undefined = undefined;
  export let size = 18;

  const EMOJI: Record<string, string> = {
    downloads: '🎵', history: '🕒', analyzer: '🔬', availability: '🌍',
    themes: '🎨', folder: '📁', settings: '⚙️',
  };
</script>

{#if pack === 'linework'}
  <svg
    class="top-ico"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    {#if name === 'downloads'}
      <path d="M9 18V5l11-2v13" /><circle cx="6.5" cy="18" r="2.8" /><circle cx="17.5" cy="16" r="2.8" />
    {:else if name === 'history'}
      <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.2 2" />
    {:else if name === 'analyzer'}
      <path d="M4 13v4M8 8v12M12 4v16M16 9v9M20 12v4" />
    {:else if name === 'availability'}
      <circle cx="12" cy="12" r="9" /><path d="M3 12h18" /><path d="M12 3c2.6 2.4 4 5.5 4 9s-1.4 6.6-4 9c-2.6-2.4-4-5.5-4-9s1.4-6.6 4-9Z" />
    {:else if name === 'themes'}
      <path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.9-.9 1.9-1.8 0-.5-.2-.9-.5-1.3-.3-.3-.5-.7-.5-1.2 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3Z" />
      <circle cx="7.6" cy="11.2" r=".9" fill="currentColor" stroke="none" /><circle cx="10.2" cy="7.4" r=".9" fill="currentColor" stroke="none" /><circle cx="14.8" cy="7.4" r=".9" fill="currentColor" stroke="none" />
    {:else if name === 'folder'}
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
    {:else if name === 'settings'}
      <circle cx="12" cy="12" r="3" /><circle cx="12" cy="12" r="6.6" /><path d="M18.60 12.00L21.40 12.00 M16.67 16.67L18.65 18.65 M12.00 18.60L12.00 21.40 M7.33 16.67L5.35 18.65 M5.40 12.00L2.60 12.00 M7.33 7.33L5.35 5.35 M12.00 5.40L12.00 2.60 M16.67 7.33L18.65 5.35" />
    {/if}
  </svg>
{:else}
  {EMOJI[name]}
{/if}

<style>
  .top-ico { display: block; flex: none; transition: color 0.15s; }
  :global(button:hover) > .top-ico { color: var(--accent-color); }
</style>
