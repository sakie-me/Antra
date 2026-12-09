<script lang="ts">
  /** "Keep this playlist in sync" (two arrows chasing each other). Deliberately
      NOT the refresh glyph: refresh is an action, this is an on/off switch. */
  export let size = 14;
</script>

<svg
  class="autosync-icon"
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
  <path d="m17 2 4 4-4 4" />
  <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
  <path d="m7 22-4-4 4-4" />
  <path d="M21 13v1a4 4 0 0 1-4 4H3" />
</svg>

<style>
  .autosync-icon { display: block; flex: none; }
</style>
