<script lang="ts">
  /** Dotted background of the Paradise Dusk theme: follows the pointer, ripples on
      click. Only draws while that theme is active; every other theme pays
      nothing (the canvas is hidden and the loop never starts). */
  import { onMount } from 'svelte';
  import { createDotField, type DotFieldColors } from './lib/dotField';

  const THEME_ID = 'paradise-dusk';
  let canvas: HTMLCanvasElement;
  let active = false;

  // The theme colours are oklch() custom properties. Resolve them to plain
  // rgb by painting one pixel, which works whatever the webview prints for a
  // computed oklch colour.
  function toRgb(cssColor: string, fallback: [number, number, number]): [number, number, number] {
    try {
      const c = document.createElement('canvas');
      c.width = c.height = 1;
      const x = c.getContext('2d', { willReadFrequently: true })!;
      x.fillStyle = '#000';
      x.fillStyle = cssColor;
      x.fillRect(0, 0, 1, 1);
      const d = x.getImageData(0, 0, 1, 1).data;
      return d[3] ? [d[0], d[1], d[2]] : fallback;
    } catch (e) { return fallback; }
  }

  function readColors(): DotFieldColors {
    const probe = document.createElement('i');
    document.body.appendChild(probe);
    probe.style.color = 'var(--accent-color)';
    const a = toRgb(getComputedStyle(probe).color, [255, 72, 180]);
    probe.style.color = 'var(--accent-strong)';
    const b = toRgb(getComputedStyle(probe).color, [255, 110, 81]);
    probe.remove();
    const light = document.documentElement.getAttribute('data-mode') === 'light'
      || (!document.documentElement.hasAttribute('data-mode')
          && typeof matchMedia === 'function'
          && matchMedia('(prefers-color-scheme: light)').matches);
    return { a, b, rest: light ? 0.15 : 0.11 };
  }

  onMount(() => {
    const field = createDotField(canvas, readColors);
    const sync = () => {
      active = document.documentElement.getAttribute('data-theme') === THEME_ID;
      field.setEnabled(active);
    };
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-mode'] });
    return () => { obs.disconnect(); field.destroy(); };
  });
</script>

<!-- z-index -1: above the page ground, below every piece of the interface. -->
<canvas bind:this={canvas} class="dot-field" hidden={!active} aria-hidden="true"></canvas>

<style>
  .dot-field {
    position: fixed;
    top: 0;
    left: 0;
    z-index: -1;
    pointer-events: none;
  }
  .dot-field[hidden] { display: none; }
</style>
