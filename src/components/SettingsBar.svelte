<script lang="ts">
  import { canShareImages } from '../lib/export'
  import { i18n } from '../lib/i18n.svelte'
  import { TRANSPARENT } from '../lib/image'
  import { store } from '../lib/store.svelte'
  import Icon from './Icon.svelte'

  let { onquick }: { onquick: (start: 'crop' | 'row' | 'col') => void } = $props()

  const shareable = canShareImages()
  const s = $derived(store.settings)
  const t = $derived(i18n.t)
  const swatches = $derived([
    { v: '#ffffff', label: t.bgWhite },
    { v: '#000000', label: t.bgBlack },
    { v: TRANSPARENT, label: t.bgTransparent },
  ])
  const arrangements = $derived([
    { v: 'v', label: t.vertical }, { v: 'h', label: t.horizontal }, { v: 'separate', label: t.separate },
  ] as const)
  const arrangement = $derived(s.separate ? 'separate' : s.direction)

  function arrange(v: typeof arrangement) {
    s.separate = v === 'separate'
    s.direction = v === 'h' ? 'h' : 'v'
  }
  const custom = $derived(!swatches.some((w) => w.v === s.bg))
</script>

<div class="bar">
  {#if store.items.length === 1}
    <!-- With one image there is nothing to combine, so show the cut buttons -->
    <div class="quick" role="group" aria-label={t.quickTools}>
      <button onclick={() => onquick('crop')}><Icon name="crop" size={18} />{t.crop}</button>
      <button onclick={() => onquick('row')}><Icon name="cut" size={18} />{t.quickRow}</button>
      <button onclick={() => onquick('col')}><Icon name="cutCol" size={18} />{t.quickColumn}</button>
    </div>
    <span class="bglabel">{t.background}</span>
  {:else}
  <div class="top">
  <div class="seg" role="group" aria-label={t.arrange}>
    {#each arrangements as a (a.v)}
      <button class={{ on: arrangement === a.v }} aria-pressed={arrangement === a.v} onclick={() => arrange(a.v)}>{a.label}</button>
    {/each}
  </div>
  {#if s.separate}
    <span class="hint">{t.separateHint}</span>
  {:else}
  <label class="fit">
    <span class="sr">{t.fit}</span>
    <select bind:value={s.fit}>
      <option value="max">{s.direction === 'v' ? t.fitWidest : t.fitTallest}</option>
      <option value="min">{s.direction === 'v' ? t.fitNarrowest : t.fitShortest}</option>
      <option value="none">{t.fitNone}</option>
    </select>
  </label>
  {/if}
  </div>
  {#if s.separate}
    {#if shareable}
      <label class="reverse"><input type="checkbox" bind:checked={s.reverseShare} />{t.reverseShare}</label>
    {/if}
    <span class="bglabel">{t.background}</span>
  {:else}
  <label class="gap">
    <span>{t.gap}</span>
    <input type="range" min="0" max="120" step="2" bind:value={s.gap} />
    <output>{s.gap}px</output>
  </label>
  {/if}
  {/if}
  <div class="colors" role="group" aria-label={t.background}>
    {#each swatches as w (w.v)}
      <button class={['sw', { on: s.bg === w.v, clear: w.v === TRANSPARENT }]} style:background-color={w.v}
        aria-label={w.label} title={w.label} aria-pressed={s.bg === w.v} onclick={() => (s.bg = w.v)}></button>
    {/each}
    <label class={['sw pick', { on: custom }]} title={t.bgCustom}>
      <input type="color" aria-label={t.bgCustom} value={custom ? s.bg : '#cc4132'} oninput={(e) => (s.bg = e.currentTarget.value)} />
    </label>
  </div>
</div>

<style>
  .bar { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 14px; padding: 10px 14px; align-items: center; border-bottom: 1px solid var(--line); background: var(--panel); }
  .top { grid-column: 1 / -1; display: flex; align-items: center; gap: 10px; }
  .seg { flex: none; }
  .seg button { padding: 0 9px; font-size: 14px; }
  .fit { flex: 1; min-width: 0; }
  .hint { flex: 1; min-width: 0; font-size: 13px; line-height: 1.3; color: var(--muted); }
  select { width: 100%; font-size: 14px; padding: 0 4px; }
  .quick { grid-column: 1 / -1; display: flex; gap: 8px; }
  .quick button { flex: 1 1 auto; min-height: 44px; padding: 0 6px; display: flex; align-items: center; justify-content: center; gap: 6px; border-radius: 10px; background: var(--panel-2); font-size: 14px; font-weight: 600; white-space: nowrap; }
  .reverse { grid-column: 1 / -1; display: flex; align-items: center; gap: 10px; min-height: 40px; font-size: 14px; cursor: pointer; }
  .bglabel { font-size: 14px; }
  .gap { display: flex; align-items: center; gap: 8px; font-size: 14px; min-width: 0; }
  .gap input { flex: 1; min-width: 0; }
  output { min-width: 42px; text-align: right; font-variant-numeric: tabular-nums; color: var(--muted); }
  .colors { display: flex; justify-content: space-between; }
  .sw { width: 32px; height: 32px; border-radius: 50%; border: 1px solid #ffffff55; position: relative; overflow: hidden; }
  .sw.on { outline: 2px solid var(--accent-2); outline-offset: 2px; }
  .clear { background-image: var(--checker); background-size: 12px 12px; }
  .pick { background: conic-gradient(#e33, #ec3, #3c5, #3ce, #54e, #e3a, #e33); cursor: pointer; }
  .pick input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
</style>
