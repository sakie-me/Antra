<script lang="ts">
  /** The one refresh / sync glyph. Replaces the text "↺", whose position in
      its box depends on the font (it sat low and to the right in round
      buttons). Colour follows `currentColor`; `spinning` turns it while a
      refresh is running. */
  export let size = 14;
  export let spinning = false;
</script>

<svg
  class="refresh-icon"
  class:spinning
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
  <path d="M3 3v5h5" />
</svg>

<style>
  .refresh-icon { display: block; flex: none; }
  .spinning { animation: refresh-icon-spin 0.9s linear infinite; }
  @keyframes refresh-icon-spin { to { transform: rotate(-360deg); } }
  @media (prefers-reduced-motion: reduce) {
    .spinning { animation-duration: 3s; }
  }
</style>
