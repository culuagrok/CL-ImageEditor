<script lang="ts">
  import { i18n } from '../lib/i18n.svelte'
  import { drawThumb, itemSize, type Item } from '../lib/image'
  import { store } from '../lib/store.svelte'
  import Icon from './Icon.svelte'

  let { onedit }: { onedit: (it: Item) => void } = $props()

  const t = $derived(i18n.t)
  const ROW = 68
  let list: HTMLElement
  let drag = $state<{ from: number; to: number; dy: number } | null>(null)

  function thumb(it: Item) {
    return (canvas: HTMLCanvasElement) => drawThumb(canvas, it, 104)
  }

  function startDrag(e: PointerEvent, from: number) {
    if (e.button) return
    e.preventDefault()
    ;(e.currentTarget as HTMLElement).focus()
    const startY = e.clientY
    const startScroll = list.scrollTop
    let y = startY
    let raf = 0
    drag = { from, to: from, dy: 0 }

    const tick = () => {
      if (!drag) return
      const box = list.getBoundingClientRect()
      const edge = 48
      if (y < box.top + edge) list.scrollTop -= 8
      else if (y > box.bottom - edge) list.scrollTop += 8
      const max = (store.items.length - 1 - from) * ROW
      drag.dy = Math.max(-from * ROW, Math.min(max, y - startY + list.scrollTop - startScroll))
      drag.to = from + Math.round(drag.dy / ROW)
      raf = requestAnimationFrame(tick)
    }
    const move = (ev: PointerEvent) => {
      if (ev.pointerId === e.pointerId) y = ev.clientY
    }
    const end = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return
      cancelAnimationFrame(raf)
      tick()
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      const d = drag
      drag = null
      if (d && ev.type === 'pointerup') store.move(d.from, d.to)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    raf = requestAnimationFrame(tick)
  }

  function onkey(e: KeyboardEvent, i: number) {
    const to = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : -1
    if (to < 0) return
    e.preventDefault()
    const id = store.items[i].id
    store.move(i, to)
    requestAnimationFrame(() => list.querySelector<HTMLElement>('[data-grip="' + id + '"]')?.focus())
  }

  function shift(i: number) {
    if (!drag) return 0
    if (i === drag.from) return drag.dy
    if (i > drag.from && i <= drag.to) return -ROW
    if (i < drag.from && i >= drag.to) return ROW
    return 0
  }
</script>

<ul bind:this={list} class={{ dragging: drag }}>
  {#each store.items as it, i (it.id)}
    {const z = $derived(itemSize(it))}
    <li class={{ held: drag?.from === i }} style:height="{ROW}px" style:transform={drag ? 'translateY(' + shift(i) + 'px)' : null}>
      <button class="grip" data-grip={it.id} aria-label={t.reorderItem(it.name)}
        onpointerdown={(e) => startDrag(e, i)} onkeydown={(e) => onkey(e, i)}>
        <Icon name="grip" />
      </button>
      <button class="open" onclick={() => onedit(it)} aria-label={t.cropItem(it.name)}>
        <span class="thumb"><canvas {@attach thumb(it)}></canvas></span>
        <span class="info">
          <span class="name">{it.name}</span>
          <span class="dim">{z.w} × {z.h}</span>
        </span>
        <span class="tool"><Icon name="crop" /></span>
      </button>
      <button class="tool" onclick={() => store.rotate(it)} aria-label={t.rotateItem(it.name)} title={t.rotate}>
        <Icon name="rotate" />
      </button>
      <button class="tool del" onclick={() => store.remove(it)} aria-label={t.removeItem(it.name)} title={t.remove}>
        <Icon name="x" />
      </button>
    </li>
  {/each}
</ul>

<style>
  ul { list-style: none; margin: 0; padding: 0; overflow-y: auto; min-height: 0; overscroll-behavior: contain; }
  ul.dragging { user-select: none; }
  ul.dragging li:not(.held) { transition: transform 0.15s; }
  li { display: flex; align-items: center; border-bottom: 1px solid var(--line); background: var(--bg); position: relative; }
  li.held { z-index: 2; background: var(--panel-2); box-shadow: 0 6px 20px #0008; }
  .grip { width: 44px; height: 100%; flex: none; color: var(--muted); touch-action: none; cursor: grab; }
  .held .grip { cursor: grabbing; color: var(--text); }
  .open { flex: 1; min-width: 0; height: 100%; display: flex; align-items: center; gap: 10px; text-align: left; }
  .thumb { width: 52px; height: 52px; flex: none; display: grid; place-items: center; }
  .thumb canvas { max-width: 52px; max-height: 52px; border-radius: 4px; background: #fff; }
  .info { flex: 1; min-width: 0; display: grid; gap: 2px; }
  .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dim { color: var(--muted); font-size: 13px; font-variant-numeric: tabular-nums; }
  .tool { width: 44px; height: 44px; flex: none; display: grid; place-items: center; }
  .del { color: var(--accent-text); }
</style>
