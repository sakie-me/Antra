<script context="module" lang="ts">
  /** Shape of status.json as the status page publishes it (only what we read). */
  export interface MirrorStatusData {
    updated_at?: string;
    overall?: string;
    services?: Record<string, { status?: string; latency_ms?: number; label?: string; quality?: string }>;
    uptime?: Record<string, Record<string, number>>;
    daily?: Record<string, Array<{ d: string; pct: number | null; up?: number; total?: number }>>;
    meta?: { poll_interval_s?: number };
  }

  export type Tone = 'ok' | 'degraded' | 'down' | 'unknown';

  /** Same rule as the chip: only values the poller really emits get a colour,
      anything else stays grey rather than claiming a problem we never saw. */
  export function toneOf(status: string | undefined): Tone {
    if (status === 'operational' || status === 'all_operational') return 'ok';
    if (status === 'degraded') return 'degraded';
    if (status === 'down' || status === 'outage' || status === 'partial_outage' || status === 'major_outage') return 'down';
    return 'unknown';
  }

  /** Colour class of one day bar. */
  export function barClass(pct: number | null | undefined): string {
    if (pct == null) return 'none';
    if (pct >= 99.5) return 'ok';
    if (pct >= 97) return 'soft';
    if (pct >= 90) return 'warn';
    return 'bad';
  }
</script>

<script lang="ts">
  /** In-app version of the public mirror status page: the same numbers the page
      shows (it reads the same status.json), without leaving Antra. */
  import { createEventDispatcher, onMount } from 'svelte';
  import { t } from './lib/i18n';

  export let data: MirrorStatusData | null = null;
  export let failed = false;
  export let loading = false;

  const dispatch = createEventDispatcher<{ close: void; openBrowser: void; reload: void }>();

  let days: 7 | 30 = 30;
  let closeBtn: HTMLButtonElement;

  onMount(() => closeBtn?.focus());

  const TONE_KEY: Record<Tone, string> = {
    ok: 'mirrors.st_operational',
    degraded: 'mirrors.st_degraded',
    down: 'mirrors.st_down',
    unknown: 'mirrors.st_unknown',
  };

  $: window_key = days === 7 ? '7d' : '30d';
  $: rows = Object.entries(data?.services || {}).map(([id, s]) => ({
    id,
    label: s.label || id,
    quality: s.quality || '',
    latency: s.latency_ms,
    tone: toneOf(s.status),
    uptime: data?.uptime?.[id]?.[window_key] as number | undefined,
    bars: (data?.daily?.[id] || []).slice(-days),
  }));
  $: overallTone = toneOf(data?.overall);
  $: online = rows.filter((r) => r.tone === 'ok').length;
  $: latencies = rows.map((r) => r.latency).filter((v): v is number => typeof v === 'number');
  $: avgMs = latencies.length ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : null;
  $: uptimes = rows.map((r) => r.uptime).filter((v): v is number => typeof v === 'number');
  $: avgUptime = uptimes.length ? uptimes.reduce((a, b) => a + b, 0) / uptimes.length : null;
  $: banner =
    overallTone === 'ok' ? $t('mirrors.all_operational')
    : overallTone === 'degraded' ? $t('mirrors.degraded_performance')
    : overallTone === 'down' ? $t('mirrors.partial_outage')
    : $t('mirrors.status_unknown');
  $: updated = data?.updated_at ? new Date(data.updated_at) : null;
  $: updatedText = updated && !isNaN(updated.getTime())
    ? $t('mirrors.updated', { time: updated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) })
    : '';

  const dayLabel = (d: string) => {
    const dt = new Date(d + 'T12:00:00');
    return isNaN(dt.getTime()) ? d : dt.toLocaleDateString([], { day: 'numeric', month: 'short' });
  };
  const pctText = (v: number) => (Math.round(v * 100) / 100).toString() + '%';

  function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape') { e.stopPropagation(); dispatch('close'); }
  }
</script>

<svelte:window on:keydown={onKey} />

<div class="ms-overlay" on:click|self={() => dispatch('close')} role="dialog" aria-modal="true" aria-label={$t('mirrors.title')} tabindex="-1">
  <div class="ms-panel">
    <header class="ms-head">
      <div class="ms-title">
        <span class="ms-title-main">{$t('mirrors.title')}</span>
        {#if updatedText}<span class="ms-title-sub">{updatedText}</span>{/if}
      </div>
      <div class="ms-actions">
        <button class="ms-btn" on:click={() => dispatch('reload')} disabled={loading} title={$t('mirrors.refresh')}>
          {loading ? $t('mirrors.loading') : $t('mirrors.refresh')}
        </button>
        <button class="ms-btn" on:click={() => dispatch('openBrowser')} title={$t('mirrors.open_browser')}>
          {$t('mirrors.open_browser')}
        </button>
        <button class="ms-btn ms-close" bind:this={closeBtn} on:click={() => dispatch('close')} aria-label={$t('common.close')} title={$t('common.close')}>×</button>
      </div>
    </header>

    {#if !data}
      <div class="ms-empty">
        {loading ? $t('mirrors.loading') : failed ? $t('mirrors.unreachable_body') : $t('mirrors.loading')}
      </div>
    {:else}
      {#if failed}
        <div class="ms-note">{$t('mirrors.stale_note')}</div>
      {/if}

      <div class="ms-banner tone-{overallTone}">
        <span class="ms-dot"></span>
        <span class="ms-banner-text">{banner}</span>
        {#if data.meta?.poll_interval_s}
          <span class="ms-banner-sub">{$t('mirrors.checked_every', { s: data.meta.poll_interval_s })}</span>
        {/if}
      </div>

      <div class="ms-stats">
        <div class="ms-stat">
          <span class="ms-stat-label">{$t('mirrors.sources_online')}</span>
          <span class="ms-stat-value">{online} / {rows.length}</span>
          <span class="ms-stat-sub">{$t('mirrors.of_sources', { total: rows.length })}</span>
        </div>
        <div class="ms-stat">
          <span class="ms-stat-label">{$t('mirrors.avg_response')}</span>
          <span class="ms-stat-value">{avgMs == null ? '-' : avgMs + ' ms'}</span>
          <span class="ms-stat-sub">{$t('mirrors.reply_time')}</span>
        </div>
        <div class="ms-stat">
          <span class="ms-stat-label">{$t('mirrors.uptime')}</span>
          <span class="ms-stat-value">{avgUptime == null ? '-' : pctText(avgUptime)}</span>
          <span class="ms-stat-sub">{$t('mirrors.across_all', { days })}</span>
        </div>
      </div>

      <div class="ms-section">
        <span class="ms-section-title">{$t('mirrors.sources')}</span>
        <div class="ms-toggle" role="group" aria-label={$t('mirrors.window')}>
          <button class:on={days === 7} on:click={() => (days = 7)}>{$t('mirrors.days_7')}</button>
          <button class:on={days === 30} on:click={() => (days = 30)}>{$t('mirrors.days_30')}</button>
        </div>
      </div>

      <div class="ms-list">
        {#each rows as r (r.id)}
          <div class="ms-source">
            <div class="ms-source-top">
              <span class="ms-source-name">{r.label}</span>
              {#if r.quality}<span class="ms-source-q">{r.quality}</span>{/if}
              <span class="ms-source-right">
                {#if typeof r.latency === 'number'}<span class="ms-source-ms">{r.latency} ms</span>{/if}
                <span class="ms-pill tone-{r.tone}"><span class="ms-dot"></span>{$t(TONE_KEY[r.tone])}</span>
              </span>
            </div>
            <div class="ms-bars" style="grid-template-columns: repeat({Math.max(r.bars.length, 1)}, 1fr)">
              {#each r.bars as b (b.d)}
                <span class="ms-bar {barClass(b.pct)}" title={b.pct == null ? dayLabel(b.d) : dayLabel(b.d) + ' · ' + pctText(b.pct)}></span>
              {/each}
            </div>
            <div class="ms-source-foot">
              <span>{r.bars.length ? dayLabel(r.bars[0].d) : ''}</span>
              <span>{r.uptime == null ? '' : $t('mirrors.pct_uptime', { pct: pctText(r.uptime) })}</span>
              <span>{$t('mirrors.today')}</span>
            </div>
          </div>
        {/each}
      </div>
    {/if}
  </div>
</div>

<style>
  /* No backdrop blur on purpose: it is recomputed on every frame behind it. */
  .ms-overlay {
    position: fixed;
    inset: 0;
    z-index: 100;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
    background: rgba(0, 0, 0, 0.62);
  }
  .ms-panel {
    width: 100%;
    max-width: 720px;
    max-height: 88vh;
    overflow-y: auto;
    padding: 20px 22px 22px;
    border-radius: 12px;
    background: var(--bg-color);
    border: 1px solid oklch(var(--bord-tint-l) var(--tint-c) var(--tint-h) / 0.2);
    box-shadow: 0 14px 40px rgba(0, 0, 0, calc(0.5 * var(--shd-k)));
    font-size: 12px;
  }

  .ms-head { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
  .ms-title { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .ms-title-main { font-size: 15px; font-weight: 600; }
  .ms-title-sub { font-size: 10px; opacity: 0.5; }
  .ms-actions { margin-left: auto; display: flex; align-items: center; gap: 6px; }
  .ms-btn {
    padding: 5px 10px;
    font-size: 10px;
    border-radius: 6px;
    cursor: pointer;
    color: inherit;
    background: oklch(var(--surf-tint-l) var(--tint-c) var(--tint-h) / 0.05);
    border: 1px solid oklch(var(--bord-tint-l) var(--tint-c) var(--tint-h) / 0.16);
  }
  .ms-btn:hover:not(:disabled) { background: oklch(var(--surf-tint-l) var(--tint-c) var(--tint-h) / 0.1); }
  .ms-btn:disabled { opacity: 0.5; cursor: default; }
  .ms-btn:focus-visible { outline: 2px solid var(--accent-color); outline-offset: 1px; }
  .ms-close { font-size: 15px; line-height: 1; padding: 3px 9px; }

  .ms-empty { padding: 40px 0; text-align: center; opacity: 0.6; }
  .ms-note {
    margin-bottom: 10px; padding: 7px 10px; border-radius: 6px; font-size: 11px;
    background: rgba(251, 146, 60, 0.1); border: 1px solid rgba(251, 146, 60, 0.35); color: #fb923c;
  }

  .tone-ok { --tone: #4ade80; }
  .tone-degraded { --tone: #fb923c; }
  .tone-down { --tone: #f87171; }
  .tone-unknown { --tone: oklch(var(--text-tint-l) var(--tint-c) var(--tint-h) / 0.45); }
  .ms-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--tone); flex: none; box-shadow: 0 0 6px var(--tone); }

  .ms-banner {
    display: flex; align-items: center; gap: 10px; padding: 12px 14px; border-radius: 10px;
    background: oklch(var(--surf-tint-l) var(--tint-c) var(--tint-h) / 0.04);
    border: 1px solid color-mix(in srgb, var(--tone) 45%, transparent);
  }
  .ms-banner-text { font-size: 14px; font-weight: 600; }
  .ms-banner-sub { margin-left: auto; font-size: 10px; opacity: 0.5; }

  .ms-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 10px; }
  .ms-stat {
    display: flex; flex-direction: column; gap: 3px; padding: 11px 13px; border-radius: 10px;
    background: oklch(var(--surf-tint-l) var(--tint-c) var(--tint-h) / 0.04);
    border: 1px solid oklch(var(--bord-tint-l) var(--tint-c) var(--tint-h) / 0.1);
  }
  .ms-stat-label { font-size: 9px; letter-spacing: 0.08em; text-transform: uppercase; opacity: 0.5; }
  .ms-stat-value { font-size: 19px; font-weight: 600; font-variant-numeric: tabular-nums; }
  .ms-stat-sub { font-size: 10px; opacity: 0.45; }

  .ms-section { display: flex; align-items: center; margin: 18px 0 8px; }
  .ms-section-title { font-size: 10px; letter-spacing: 0.08em; text-transform: uppercase; opacity: 0.55; }
  .ms-toggle { margin-left: auto; display: inline-flex; border-radius: 6px; overflow: hidden; border: 1px solid oklch(var(--bord-tint-l) var(--tint-c) var(--tint-h) / 0.16); }
  .ms-toggle button { padding: 4px 10px; font-size: 10px; border: 0; cursor: pointer; color: inherit; background: transparent; opacity: 0.6; }
  .ms-toggle button.on { opacity: 1; background: oklch(var(--surf-tint-l) var(--tint-c) var(--tint-h) / 0.1); }
  .ms-toggle button:focus-visible { outline: 2px solid var(--accent-color); outline-offset: -2px; }

  .ms-list { display: flex; flex-direction: column; gap: 8px; }
  .ms-source {
    padding: 11px 13px 9px; border-radius: 10px;
    background: oklch(var(--surf-tint-l) var(--tint-c) var(--tint-h) / 0.03);
    border: 1px solid oklch(var(--bord-tint-l) var(--tint-c) var(--tint-h) / 0.1);
  }
  .ms-source-top { display: flex; align-items: baseline; gap: 8px; margin-bottom: 8px; }
  .ms-source-name { font-weight: 600; font-size: 12px; }
  .ms-source-q { font-size: 10px; opacity: 0.45; }
  .ms-source-right { margin-left: auto; display: inline-flex; align-items: center; gap: 10px; }
  .ms-source-ms { font-size: 10px; opacity: 0.5; font-variant-numeric: tabular-nums; }
  .ms-pill {
    display: inline-flex; align-items: center; gap: 6px; padding: 2px 8px; border-radius: 999px; font-size: 10px;
    color: var(--tone); border: 1px solid color-mix(in srgb, var(--tone) 45%, transparent);
  }
  .ms-pill .ms-dot { width: 6px; height: 6px; box-shadow: none; }

  .ms-bars { display: grid; gap: 3px; height: 26px; }
  .ms-bar { border-radius: 2px; background: #4ade80; }
  .ms-bar.soft { background: #86d98f; }
  .ms-bar.warn { background: #fbbf24; }
  .ms-bar.bad { background: #f87171; }
  .ms-bar.none { background: oklch(var(--surf-tint-l) var(--tint-c) var(--tint-h) / 0.12); }
  .ms-source-foot { display: flex; justify-content: space-between; margin-top: 6px; font-size: 10px; opacity: 0.45; }

  @media (max-width: 560px) {
    .ms-stats { grid-template-columns: 1fr; }
  }
</style>
