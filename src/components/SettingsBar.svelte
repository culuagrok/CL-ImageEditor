<script lang="ts">
  import { TRANSPARENT } from '../lib/image'
  import { store } from '../lib/store.svelte'

  const s = $derived(store.settings)
  const swatches = [
    { v: '#ffffff', label: 'Nền trắng' },
    { v: '#000000', label: 'Nền đen' },
    { v: TRANSPARENT, label: 'Nền trong suốt' },
  ]
  const custom = $derived(!swatches.some((w) => w.v === s.bg))
</script>

<div class="bar">
  <div class="seg" role="group" aria-label="Hướng ghép">
    <button class={{ on: s.direction === 'v' }} aria-pressed={s.direction === 'v'} onclick={() => (s.direction = 'v')}>Dọc</button>
    <button class={{ on: s.direction === 'h' }} aria-pressed={s.direction === 'h'} onclick={() => (s.direction = 'h')}>Ngang</button>
  </div>
  <label class="fit">
    <span class="sr">Căn cỡ ảnh</span>
    <select bind:value={s.fit}>
      <option value="max">{s.direction === 'v' ? 'Bằng ảnh rộng nhất' : 'Bằng ảnh cao nhất'}</option>
      <option value="min">{s.direction === 'v' ? 'Bằng ảnh hẹp nhất' : 'Bằng ảnh thấp nhất'}</option>
      <option value="none">Giữ cỡ gốc</option>
    </select>
  </label>
  <label class="gap">
    <span>Cách</span>
    <input type="range" min="0" max="120" step="2" bind:value={s.gap} />
    <output>{s.gap}px</output>
  </label>
  <div class="colors" role="group" aria-label="Màu nền">
    {#each swatches as w (w.v)}
      <button class={['sw', { on: s.bg === w.v, clear: w.v === TRANSPARENT }]} style:background-color={w.v}
        aria-label={w.label} title={w.label} aria-pressed={s.bg === w.v} onclick={() => (s.bg = w.v)}></button>
    {/each}
    <label class={['sw pick', { on: custom }]} title="Chọn màu khác">
      <input type="color" aria-label="Chọn màu nền khác" value={custom ? s.bg : '#cc4132'} oninput={(e) => (s.bg = e.currentTarget.value)} />
    </label>
  </div>
</div>

<style>
  .bar { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 14px; padding: 10px 14px; align-items: center; border-bottom: 1px solid var(--line); background: var(--panel); }
  select { width: 100%; font-size: 14px; padding: 0 4px; }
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
