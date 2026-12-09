/*
 * thumbFallback: Svelte action for cover/thumbnail <img> elements.
 *
 * A broken image URL (expired CDN link, deleted playlist cover…) makes the
 * webview draw its own "?" icon with the alt text on top. This action replaces
 * that with a small neutral SVG that follows the theme.
 *
 *   <img src={url} alt={name} use:thumbFallback />
 *
 * How it works, and why it is written this way:
 *   - The <img> is hidden and a <span> is inserted right after it. The <img> is
 *     never removed or replaced, because Svelte still owns it and will detach
 *     it itself later (removing it here would make that detach throw).
 *   - The <span> copies the <img> className, so the sizing rules (and Svelte's
 *     scoped-style hash class) that applied to the image apply to it too.
 *   - If the same <img> later loads fine (its src changed after a library
 *     refresh), the fallback is removed and the image comes back.
 *   - The visuals live in style.css (.thumb-fallback), not here.
 */
import { tr } from './i18n';

const SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/>' +
  '<circle cx="9" cy="10" r="1.6"/>' +
  '<path d="M4 17l5-4.5 3.5 3 2.5-2 5 3"/>' +
  '<path d="M4 4l16 16"/>' +
  '</svg>';

export function thumbFallback(img: HTMLImageElement) {
  let fallback: HTMLElement | null = null;

  function show() {
    if (fallback) return;
    const label = tr('app.thumb_missing');
    fallback = document.createElement('span');
    fallback.className = `${img.className} thumb-fallback`;
    fallback.setAttribute('role', 'img');
    fallback.setAttribute('aria-label', img.alt ? `${img.alt} (${label})` : label);
    fallback.title = label;
    fallback.innerHTML = SVG;
    img.style.display = 'none';
    img.after(fallback);
  }

  function hide() {
    if (!fallback) return;
    fallback.remove();
    fallback = null;
    img.style.display = '';
  }

  img.addEventListener('error', show);
  img.addEventListener('load', hide);
  // The error may already have fired before the action was attached.
  if (img.getAttribute('src') && img.complete && img.naturalWidth === 0) show();

  return {
    destroy() {
      img.removeEventListener('error', show);
      img.removeEventListener('load', hide);
      fallback?.remove();
      fallback = null;
    },
  };
}
