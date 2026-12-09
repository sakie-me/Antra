/* Dotted background that follows the pointer and ripples on click.

   Pure DOM + canvas, no dependency. Built to cost nothing when nothing moves:
   the grid is drawn once, and the animation loop only runs while the pointer is
   active or a ripple is travelling, then stops by itself. */

export interface DotFieldColors {
  /** [r, g, b] 0-255 for the two ends of the resting gradient. */
  a: [number, number, number];
  b: [number, number, number];
  /** Resting dot opacity (light grounds need a stronger one). */
  rest: number;
}

interface Ripple { x: number; y: number; t0: number }

const SPACING = 20;        // px between dots
const BASE_R = 1.05;       // resting radius
const POINTER_R = 150;     // reach of the pointer glow
const POINTER_ALPHA = 0.26; // how bright a dot under the pointer gets (text sits on top of it)
const POINTER_GAIN = 0.6;  // strength of the pointer lift (1 = the first version; clicks are unchanged)
const RIPPLE_SPEED = 560;  // px/s
const RIPPLE_LIFE = 1500;  // ms
const RIPPLE_WIDTH = 44;   // thickness of the wave front

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function createDotField(canvas: HTMLCanvasElement, readColors: () => DotFieldColors) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { destroy() {}, refresh() {}, setEnabled() {} };

  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  let w = 0, h = 0, dpr = 1;
  let colors = readColors();
  let enabled = true;
  let raf = 0;
  let idleTimer = 0;

  // Pointer: the target is where the mouse is, cur trails it a little so the
  // glow glides instead of snapping; power fades the glow in and out.
  let tx = -9999, ty = -9999, cx = -9999, cy = -9999;
  let power = 0, targetPower = 0;
  let lastMove = 0;
  const ripples: Ripple[] = [];

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    needFull = true; // resizing blanks the canvas
    draw(performance.now());
  }

  // Redraw only what changed. While just the pointer glow moves, that is a
  // square around the pointer (the old and the new position), not the whole
  // screen. A ripple travels across the screen, so while one is alive (and for
  // one frame after) the whole canvas is redrawn.
  let needFull = true;
  let prevBox: [number, number, number, number] | null = null;

  function draw(now: number) {
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!enabled) { ctx!.clearRect(0, 0, w, h); prevBox = null; return; }

    const cols = Math.ceil(w / SPACING) + 1;
    const rows = Math.ceil(h / SPACING) + 1;
    const ox = (w - (cols - 1) * SPACING) / 2;
    const oy = (h - (rows - 1) * SPACING) / 2;
    const live = ripples.filter((r) => now - r.t0 < RIPPLE_LIFE);

    const full = needFull || live.length > 0;
    needFull = live.length > 0;

    let i0 = 0, i1 = cols - 1, j0 = 0, j1 = rows - 1;
    let clipped = false;
    if (full) ctx!.clearRect(0, 0, w, h);
    const reach = POINTER_R * 2 + 16;
    const box: [number, number, number, number] | null = power > 0.01
      ? [cx - reach, cy - reach, cx + reach, cy + reach] : null;
    if (!full) {
      const parts = [prevBox, box].filter(Boolean) as [number, number, number, number][];
      if (!parts.length) { prevBox = null; return; }
      const x0 = Math.max(0, Math.min(...parts.map((b) => b[0])));
      const y0 = Math.max(0, Math.min(...parts.map((b) => b[1])));
      const x1 = Math.min(w, Math.max(...parts.map((b) => b[2])));
      const y1 = Math.min(h, Math.max(...parts.map((b) => b[3])));
      ctx!.clearRect(x0, y0, x1 - x0, y1 - y0);
      // Draw clipped to the cleared area, so a dot on its border is neither
      // painted twice nor cut off. Dots whose centre is just outside can still
      // reach in (radius + push), hence the margin.
      ctx!.save();
      ctx!.beginPath();
      ctx!.rect(x0, y0, x1 - x0, y1 - y0);
      ctx!.clip();
      clipped = true;
      const m = 16;
      i0 = Math.max(0, Math.ceil((x0 - m - ox) / SPACING));
      i1 = Math.min(cols - 1, Math.floor((x1 + m - ox) / SPACING));
      j0 = Math.max(0, Math.ceil((y0 - m - oy) / SPACING));
      j1 = Math.min(rows - 1, Math.floor((y1 + m - oy) / SPACING));
    }
    prevBox = box;

    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const x0 = ox + i * SPACING;
        const y0 = oy + j * SPACING;

        // Resting colour: a slow diagonal blend between the two accents.
        const g = Math.min(1, Math.max(0, (x0 + y0) / (w + h || 1)));
        let r = lerp(colors.a[0], colors.b[0], g);
        let gr = lerp(colors.a[1], colors.b[1], g);
        let b = lerp(colors.a[2], colors.b[2], g);
        let alpha = colors.rest;
        let rad = BASE_R;
        let dx = 0, dy = 0;

        if (power > 0.01) {
          const ddx = x0 - cx, ddy = y0 - cy;
          const d = Math.hypot(ddx, ddy);
          if (d < POINTER_R * 2) {
            const f = Math.exp(-((d / POINTER_R) ** 2)) * power;
            rad += POINTER_GAIN * 2.9 * f;
            alpha += (1 - colors.rest) * POINTER_ALPHA * f;
            // pushed gently away from the pointer
            if (d > 0.5) { dx += (ddx / d) * POINTER_GAIN * 9 * f; dy += (ddy / d) * POINTER_GAIN * 9 * f; }
            // the glow warms from the first accent toward the second
            r = lerp(r, colors.b[0], POINTER_GAIN * f * 0.7);
            gr = lerp(gr, colors.b[1], POINTER_GAIN * f * 0.7);
            b = lerp(b, colors.b[2], POINTER_GAIN * f * 0.7);
          }
        }

        for (const rp of live) {
          const age = (now - rp.t0) / RIPPLE_LIFE;
          const front = ((now - rp.t0) / 1000) * RIPPLE_SPEED;
          const ddx = x0 - rp.x, ddy = y0 - rp.y;
          const d = Math.hypot(ddx, ddy);
          const k = (d - front) / RIPPLE_WIDTH;
          if (k > -3 && k < 3) {
            const f = Math.exp(-(k * k)) * (1 - age) * (1 - age);
            rad += 3.8 * f;
            alpha += (1 - colors.rest) * 1.1 * f;
            if (d > 0.5) { dx += (ddx / d) * 14 * f; dy += (ddy / d) * 14 * f; }
            // the wave front flashes toward white-hot
            r = lerp(r, 255, f * 0.6);
            gr = lerp(gr, 255, f * 0.6);
            b = lerp(b, 255, f * 0.6);
          }
        }

        ctx!.fillStyle = `rgba(${r | 0},${gr | 0},${b | 0},${Math.min(1, alpha).toFixed(3)})`;
        ctx!.beginPath();
        ctx!.arc(x0 + dx, y0 + dy, rad, 0, Math.PI * 2);
        ctx!.fill();
      }
    }
    if (clipped) ctx!.restore();
  }

  function frame(now: number) {
    raf = 0;
    // glide toward the pointer, fade the glow in/out
    const k = 0.22;
    cx = lerp(cx, tx, k);
    cy = lerp(cy, ty, k);
    if (cx < -9000) { cx = tx; cy = ty; }
    power = lerp(power, targetPower, 0.14);
    // go quiet shortly after the pointer stops
    if (now - lastMove > 1400) targetPower = 0;

    draw(now);

    const rippling = ripples.some((r) => now - r.t0 < RIPPLE_LIFE);
    while (ripples.length && now - ripples[0].t0 >= RIPPLE_LIFE) ripples.shift();
    const settling = Math.abs(power - targetPower) > 0.01
      || Math.hypot(cx - tx, cy - ty) > 0.5 && targetPower > 0;
    if (rippling || settling) wake();
    else {
      power = targetPower;
      draw(now);
      // The pointer is at rest but the glow is still lit: come back when the
      // idle delay is over so it fades out (the loop itself is stopped).
      if (targetPower > 0) {
        if (idleTimer) clearTimeout(idleTimer);
        idleTimer = window.setTimeout(wake, Math.max(0, 1400 - (now - lastMove)) + 30);
      }
    }
  }

  function wake() {
    idleTimer = 0;
    if (!raf && enabled && !document.hidden) raf = requestAnimationFrame(frame);
  }

  function onMove(e: PointerEvent) {
    if (!enabled || reduced) return;
    tx = e.clientX; ty = e.clientY;
    lastMove = performance.now();
    targetPower = 1;
    wake();
  }
  function onLeave() { targetPower = 0; wake(); }
  function onDown(e: PointerEvent) {
    if (!enabled || reduced) return;
    ripples.push({ x: e.clientX, y: e.clientY, t0: performance.now() });
    if (ripples.length > 6) ripples.shift();
    tx = e.clientX; ty = e.clientY;
    lastMove = performance.now();
    targetPower = 1;
    wake();
  }
  function onVisibility() {
    if (document.hidden) { if (raf) cancelAnimationFrame(raf); raf = 0; }
    else { needFull = true; draw(performance.now()); wake(); }
  }

  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onDown, { passive: true });
  document.addEventListener('pointerleave', onLeave);
  document.addEventListener('visibilitychange', onVisibility);
  resize();

  return {
    /** Re-read the theme colours (theme or light/dark mode changed). */
    refresh() { colors = readColors(); needFull = true; draw(performance.now()); },
    setEnabled(on: boolean) {
      enabled = on;
      if (!on) { if (raf) cancelAnimationFrame(raf); raf = 0; ripples.length = 0; }
      colors = readColors();
      needFull = true;
      draw(performance.now());
    },
    destroy() {
      if (raf) cancelAnimationFrame(raf);
      if (idleTimer) clearTimeout(idleTimer);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      document.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', onVisibility);
    },
  };
}
