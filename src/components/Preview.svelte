<script lang="ts">
  import { layout, outputGroups } from '../lib/geometry'
  import { i18n } from '../lib/i18n.svelte'
  import { drawPreview, itemSize, TRANSPARENT, type Item } from '../lib/image'
  import { store } from '../lib/store.svelte'
  import Icon from './Icon.svelte'

  const t = $derived(i18n.t)
  let wide = $state(false)
  const size = $derived(layout(store.items.map(itemSize), store.settings))
  const vertical = $derived(store.settings.direction === 'v')

  const separate = $derived(store.settings.separate && store.items.length > 1)
  const groups = $derived(outputGroups(store.items, separate))
  // Many canvases share the memory budget.
  const area = $derived(separate ? Math.min(1_500_000, 24_000_000 / groups.length) : undefined)

  function draw(group: Item[]) {
    return (canvas: HTMLCanvasElement) => {
      // Read every dependency now, but batch the drawing per frame.
      const items = group.map((it) => ({ ...it, edits: $state.snapshot(it.edits) }))
      const settings = $state.snapshot(store.settings)
      const max = area
      const raf = requestAnimationFrame(() => drawPreview(canvas, items, settings, max))
      return () => cancelAnimationFrame(raf)
    }
  }
</script>

<section aria-label={t.preview}>
  <div class={['view', { wide, vertical, separate }]}>
    {#each groups as group (separate ? group[0].id : '')}
      <canvas {@attach draw(group)} class={{ checker: store.settings.bg === TRANSPARENT }}></canvas>
    {/each}
  </div>
  <div class="meta">
    <span>{separate ? t.fileCount(groups.length) : size.w + ' × ' + size.h}</span>
    <button onclick={() => (wide = !wide)} aria-pressed={wide}>
      <Icon name={wide ? 'fitAll' : 'fitWidth'} size={18} />{wide ? t.showAll : t.enlarge}
    </button>
  </div>
</section>

<style>
  section { position: relative; min-height: 0; min-width: 0; background: var(--stage); }
  .view { position: absolute; inset: 0; display: flex; padding: 14px 14px 52px; }
  canvas { margin: auto; max-width: 100%; max-height: 100%; box-shadow: 0 2px 16px #0007; }
  .checker { background: var(--checker) 0 0 / 16px 16px #fff; }
  .separate { gap: 14px; overflow: auto; }
  .separate canvas { flex: none; }
  .separate.wide { flex-direction: column; }
  .wide { overflow: auto; }
  .wide canvas { flex: none; }
  .wide.vertical canvas { width: min(100%, 900px); max-height: none; }
  .wide:not(.vertical) canvas { height: 100%; max-width: none; }
  .meta { position: absolute; bottom: 8px; left: 50%; transform: translateX(-50%); width: max-content; display: flex; align-items: center; background: #1b1b1aee; border-radius: 99px; padding-left: 14px; font-size: 13px; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .meta button { display: flex; gap: 6px; align-items: center; min-height: 36px; padding: 0 14px 0 12px; margin-left: 10px; border-left: 1px solid var(--line); }
</style>
