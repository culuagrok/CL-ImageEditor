<script lang="ts">
  import { onMount, tick } from 'svelte'
  import {
    applyTemplate, clamp, cropToRatio, flip, noEdits, orientedSize, pieces, resizeCrop, rotateCW,
    type Cut, type Edits, type Rect, type Template,
  } from '../lib/geometry'
  import { i18n } from '../lib/i18n.svelte'
  import { decode, drawEdited, drawOriented, uid, type Decoded, type Item } from '../lib/image'
  import { store } from '../lib/store.svelte'
  import { templates } from '../lib/templates.svelte'
  import Icon from './Icon.svelte'

  let { item, start = 'crop', onclose }: { item: Item; start?: 'crop' | 'row' | 'col'; onclose: () => void } = $props()

  const PAD = 28
  const t = $derived(i18n.t)
  const ratios = $derived([
    { label: t.free, v: null }, { label: '1:1', v: 1 }, { label: '4:3', v: 4 / 3 }, { label: '3:4', v: 3 / 4 },
    { label: '16:9', v: 16 / 9 }, { label: '9:16', v: 9 / 16 },
  ])
  const handles = ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se']

  let dialog: HTMLDialogElement
  let stage = $state<HTMLElement>()
  let canvas = $state<HTMLCanvasElement>()
  let src = $state.raw<Decoded | null>(null)
  // svelte-ignore state_referenced_locally
  let edits = $state<Edits>($state.snapshot(item.edits))
  // svelte-ignore state_referenced_locally
  let tab = $state<'crop' | 'cut' | 'tpl'>(start === 'crop' ? 'crop' : 'cut')
  let ratio = $state<number | null>(null)
  let picked = $state<string | null>(null)
  let result = $state(false)
  let naming = $state<string | null>(null)
  let misfit = $state(false)
  let zoom = $state(1)
  let sw = $state(0)
  let sh = $state(0)

  const size = $derived(orientedSize(item, edits.orient))
  const full = $derived<Rect>({ x: 0, y: 0, ...size })
  const crop = $derived(edits.crop ?? full)
  const isFull = $derived(crop.w === size.w && crop.h === size.h)
  const out = $derived(pieces(item, edits))
  const empty = $derived(!out.w || !out.h)
  const touched = $derived(!isFull || edits.cuts.length > 0 || edits.orient.r > 0 || edits.orient.f)
  const cut = $derived(edits.cuts.find((c) => c.id === picked) ?? null)

  /** Size of the image being shown; k = screen px per image px. */
  const shown = $derived(result && !empty ? { w: out.w, h: out.h } : size)
  const fitK = $derived(Math.max(0.001, Math.min((sw - PAD * 2) / shown.w, (sh - PAD * 2) / shown.h, 4)))
  const k = $derived(fitK * zoom)

  onMount(() => {
    dialog.showModal()
    let gone = false
    decode(item.blob).then(
      async (d) => {
        if (gone) return d.close()
        src = d
        await tick()
        // Opened from a quick cut button: add a strip that is ready to drag.
        if (start !== 'crop') addCut(start)
      },
      () => {
        store.notify(i18n.t.cantOpen)
        onclose()
      },
    )
    return () => {
      gone = true
      src?.close()
    }
  })

  $effect(() => {
    if (!src || !canvas) return
    if (result && !empty) {
      const m = Math.min(1, Math.sqrt(8_000_000 / (out.w * out.h)))
      canvas.width = Math.max(1, Math.round(out.w * m))
      canvas.height = Math.max(1, Math.round(out.h * m))
      const ctx = canvas.getContext('2d')!
      ctx.imageSmoothingQuality = 'high'
      drawEdited(ctx, src.src, src, item, $state.snapshot(edits), { x: 0, y: 0, w: canvas.width, h: canvas.height })
    } else {
      // Depends on orientation only, so dragging the frame does not redraw the image.
      drawOriented(canvas, src, { orient: { r: edits.orient.r, f: edits.orient.f }, crop: null, cuts: [] })
    }
  })

  async function setZoom(next: number) {
    if (!stage) return
    next = clamp(next, 1, 12)
    const rx = (stage.scrollLeft + sw / 2) / stage.scrollWidth
    const ry = (stage.scrollTop + sh / 2) / stage.scrollHeight
    zoom = next
    await tick()
    stage.scrollLeft = rx * stage.scrollWidth - sw / 2
    stage.scrollTop = ry * stage.scrollHeight - sh / 2
  }

  /** Mouse or touch drag that auto-scrolls near the edges of the viewport. */
  function drag(e: PointerEvent, move: (dx: number, dy: number) => void) {
    if (e.button || !stage) return
    e.preventDefault()
    e.stopPropagation()
    const el = e.currentTarget as HTMLElement
    const view = stage
    el.setPointerCapture(e.pointerId)
    const from = { x: e.clientX + view.scrollLeft, y: e.clientY + view.scrollTop }
    let at = { x: e.clientX, y: e.clientY }
    let moved = false
    let raf = 0
    const step = () => {
      if (moved && zoom > 1) {
        const b = view.getBoundingClientRect()
        const push = (v: number, lo: number, hi: number) => (v < lo + 30 ? -7 : v > hi - 30 ? 7 : 0)
        view.scrollLeft += push(at.x, b.left, b.right)
        view.scrollTop += push(at.y, b.top, b.bottom)
      }
      if (moved) move((at.x + view.scrollLeft - from.x) / k, (at.y + view.scrollTop - from.y) / k)
      raf = requestAnimationFrame(step)
    }
    const onmove = (ev: PointerEvent) => {
      moved ||= Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) > 2
      at = { x: ev.clientX, y: ev.clientY }
    }
    const stop = () => {
      cancelAnimationFrame(raf)
      if (moved) move((at.x + view.scrollLeft - from.x) / k, (at.y + view.scrollTop - from.y) / k)
      el.removeEventListener('pointermove', onmove)
      el.removeEventListener('lostpointercapture', stop)
    }
    el.addEventListener('pointermove', onmove)
    el.addEventListener('lostpointercapture', stop)
    raf = requestAnimationFrame(step)
  }

  function dragCrop(e: PointerEvent, handle: string) {
    const start = { ...crop }
    drag(e, (dx, dy) => {
      edits.crop = handle
        ? resizeCrop(start, handle, dx, dy, size, ratio)
        : {
            ...start,
            x: Math.round(clamp(start.x + dx, 0, size.w - start.w)),
            y: Math.round(clamp(start.y + dy, 0, size.h - start.h)),
          }
    })
  }

  const lenOf = (c: Cut) => (c.axis === 'row' ? size.h : size.w)

  function setCut(c: Cut, start: number, end: number) {
    const live = edits.cuts.find((x) => x.id === c.id)
    if (!live) return
    live.start = clamp(Math.round(start) || 0, 0, lenOf(c) - 1)
    live.end = clamp(Math.round(end) || 0, live.start + 1, lenOf(c))
  }

  function dragCut(e: PointerEvent, c: Cut, part: 'start' | 'end' | 'body') {
    picked = c.id
    const { start, end } = c
    drag(e, (dx, dy) => {
      const d = c.axis === 'row' ? dy : dx
      if (part === 'start') setCut(c, Math.min(start + d, end - 1), end)
      else if (part === 'end') setCut(c, start, Math.max(end + d, start + 1))
      else {
        const s = clamp(start + d, 0, lenOf(c) - (end - start))
        setCut(c, s, Math.round(s) + end - start)
      }
    })
  }

  function addCut(axis: Cut['axis']) {
    if (!stage || !canvas) return
    result = false
    // Place the strip in the middle of the visible area, inside the crop frame.
    const v = stage.getBoundingClientRect()
    const c = canvas.getBoundingClientRect()
    const [lo, hi] = axis === 'row'
      ? [Math.max(crop.y, (v.top - c.top) / k), Math.min(crop.y + crop.h, (v.bottom - c.top) / k)]
      : [Math.max(crop.x, (v.left - c.left) / k), Math.min(crop.x + crop.w, (v.right - c.left) / k)]
    const [a, b] = hi - lo > 10 ? [lo, hi] : axis === 'row' ? [crop.y, crop.y + crop.h] : [crop.x, crop.x + crop.w]
    const mid = (a + b) / 2
    const half = Math.max(1, (b - a) * 0.1)
    const next: Cut = { id: uid(), axis, start: 0, end: 1 }
    edits.cuts.push(next)
    setCut(next, mid - half, mid + half)
    picked = next.id
  }

  function removeCut(id: string) {
    edits.cuts = edits.cuts.filter((c) => c.id !== id)
    picked = edits.cuts.at(-1)?.id ?? null
  }

  function setRatio(v: number | null) {
    ratio = v
    if (v) edits.crop = cropToRatio(crop, size, v)
  }

  function setCropField(key: keyof Rect, v: number) {
    if (!Number.isFinite(v)) return
    ratio = null
    const c = { ...crop, [key]: Math.round(v) }
    c.x = clamp(c.x, 0, size.w - 1)
    c.y = clamp(c.y, 0, size.h - 1)
    c.w = clamp(c.w, 1, size.w - c.x)
    c.h = clamp(c.h, 1, size.h - c.y)
    edits.crop = c
  }

  function turn() {
    edits = rotateCW($state.snapshot(edits), item)
    if (ratio) ratio = 1 / ratio
  }

  function reset() {
    edits = noEdits()
    ratio = null
    picked = null
    result = false
  }

  function finalEdits() {
    const e = $state.snapshot(edits)
    if (isFull) e.crop = null
    return e
  }

  function done() {
    if (empty) return
    item.edits = finalEdits()
    onclose()
  }

  function show(next: typeof tab) {
    tab = next
    naming = null
    misfit = false
    if (next !== 'tpl') result = false
  }

  function useTemplate(tpl: Template) {
    const next = applyTemplate($state.snapshot(tpl), item)
    misfit = !next
    if (!next) return
    edits = next
    ratio = null
    picked = null
    result = true
  }

  /** Saving a template also finishes this image, which saves a tap. */
  function saveTemplate(e: SubmitEvent) {
    e.preventDefault()
    const name = naming?.trim()
    if (!name || empty) return
    templates.save(name, item, finalEdits())
    done()
  }

  const focusAll = (el: HTMLInputElement) => el.select()

  const near = (a: number | null, b: number | null) => a === b || (!!a && !!b && Math.abs(a - b) < 0.001)
</script>

<dialog bind:this={dialog} aria-label={t.cropItem(item.name)} oncancel={(e) => { e.preventDefault(); if (naming !== null) naming = null; else onclose() }}>
  <header>
    <button class="icon" onclick={onclose} aria-label={t.discard}><Icon name="back" /></button>
    <span class={['size', { bad: empty }]}>{empty ? t.nothingLeft : out.w + ' × ' + out.h}</span>
    <button class="ghost" onclick={reset}>{t.reset}</button>
    <button class="primary" onclick={done} disabled={empty}><Icon name="check" size={20} />{t.done}</button>
  </header>

  <div class="stagewrap">
    <div class="stage" bind:this={stage} bind:clientWidth={sw} bind:clientHeight={sh}>
      <div class="pad" style:padding="{PAD}px">
        <div class="img" style:width="{shown.w * k}px" style:height="{shown.h * k}px">
          <canvas bind:this={canvas}></canvas>
          {#if !src}
            <p class="wait">{t.opening}</p>
          {:else if !result}
            <div class="clip">
              <div class="shade" style:left="{crop.x * k}px" style:top="{crop.y * k}px"
                style:width="{crop.w * k}px" style:height="{crop.h * k}px"></div>
            </div>
            {#each edits.cuts as c (c.id)}
              {const row = $derived(c.axis === 'row')}
              <div class={['cut', c.axis, { live: tab === 'cut', on: c.id === picked && tab === 'cut' }]}
                style:left={row ? '0' : c.start * k + 'px'} style:top={row ? c.start * k + 'px' : '0'}
                style:width={row ? '100%' : (c.end - c.start) * k + 'px'}
                style:height={row ? (c.end - c.start) * k + 'px' : '100%'}>
                {#if tab === 'cut'}
                  <!-- Keyboard users have the number fields below -->
                  <div class="body" role="presentation" onpointerdown={(e) => dragCut(e, c, 'body')}></div>
                  <div class="edge start" role="presentation" onpointerdown={(e) => dragCut(e, c, 'start')}></div>
                  <div class="edge end" role="presentation" onpointerdown={(e) => dragCut(e, c, 'end')}></div>
                {/if}
              </div>
            {/each}
            {#if tab === 'crop'}
              <div class={['frame', { full: isFull }]} role="presentation"
                style:left="{crop.x * k}px" style:top="{crop.y * k}px"
                style:width="{crop.w * k}px" style:height="{crop.h * k}px"
                onpointerdown={(e) => dragCrop(e, '')}>
                {#each handles as h (h)}
                  <div class={['h', h, { corner: h.length === 2 }]} role="presentation" onpointerdown={(e) => dragCrop(e, h)}></div>
                {/each}
              </div>
            {/if}
          {/if}
        </div>
      </div>
    </div>
    <div class="zoom">
      <button onclick={() => setZoom(zoom / 1.5)} disabled={zoom <= 1} aria-label={t.zoomOut}><Icon name="minus" size={18} /></button>
      <button class="pct" onclick={() => setZoom(1)} title={t.zoomFit}>{Math.round(k * 100)}%</button>
      <button onclick={() => setZoom(zoom * 1.5)} disabled={zoom >= 12} aria-label={t.zoomIn}><Icon name="plus" size={18} /></button>
      <button class={['eye', { on: result }]} aria-pressed={result} disabled={empty} onclick={() => (result = !result)}>
        <Icon name="eye" size={18} />{t.result}
      </button>
    </div>
  </div>

  <footer>
    <div class="opts">
      {#if tab === 'crop'}
        <div class="chips" role="group" aria-label={t.ratio}>
          {#each ratios as r (r.label)}
            <button class={['chip', { on: near(ratio, r.v) }]} aria-pressed={near(ratio, r.v)} onclick={() => { result = false; setRatio(r.v) }}>{r.label}</button>
          {/each}
        </div>
        <div class="nums">
          {#each [['x', t.left], ['y', t.top], ['w', t.width], ['h', t.height]] as const as [key, label] (key)}
            <label>{label}<input type="number" inputmode="numeric" min="0" value={crop[key]}
              onchange={(e) => { setCropField(key, e.currentTarget.valueAsNumber); e.currentTarget.value = String(crop[key]) }} /></label>
          {/each}
        </div>
      {:else if tab === 'tpl'}
        {#if naming !== null}
          <form class="name" onsubmit={saveTemplate}>
            <input type="text" bind:value={naming} aria-label={t.templateName} maxlength="40" autocomplete="off" {@attach focusAll} />
            <button class="chip on" disabled={!naming.trim()}>{t.save}</button>
            <button type="button" class="icon" onclick={() => (naming = null)} aria-label={t.close}><Icon name="x" /></button>
          </form>
        {:else}
          <div class="chips">
            {#if touched && !empty}
              <button class="chip" onclick={() => (naming = templates.suggestName())}><Icon name="plus" size={16} />{t.saveTemplate}</button>
            {/if}
            {#each templates.list as tpl (tpl.id)}
              <button class="chip" onclick={() => useTemplate(tpl)}><Icon name="template" size={16} />{tpl.name}</button>
            {/each}
          </div>
          {#if misfit}<p class="hint bad">{t.templateMisfit}</p>
          {:else if !touched}<p class="hint">{t.templateHint}</p>{/if}
        {/if}
      {:else}
        <div class="chips">
          <button class="chip" onclick={() => addCut('row')}><Icon name="plus" size={16} />{t.addRow}</button>
          <button class="chip" onclick={() => addCut('col')}><Icon name="plus" size={16} />{t.addColumn}</button>
          {#if cut}
            <button class="chip" onclick={() => removeCut(cut.id)}><Icon name="trash" size={16} />{t.deleteCut}</button>
          {/if}
        </div>
        {#if cut}
          <div class="nums two">
            <label>{t.from}<input type="number" inputmode="numeric" min="0" value={cut.start}
              onchange={(e) => { setCut(cut, Math.min(e.currentTarget.valueAsNumber, cut.end - 1), cut.end); e.currentTarget.value = String(cut.start) }} /></label>
            <label>{t.to}<input type="number" inputmode="numeric" min="1" value={cut.end}
              onchange={(e) => { setCut(cut, cut.start, e.currentTarget.valueAsNumber); e.currentTarget.value = String(cut.end) }} /></label>
          </div>
        {:else}
          <p class="hint">{t.cutHint}</p>
        {/if}
      {/if}
    </div>
    <div class="tools">
      <div class="seg" role="group" aria-label={t.tools}>
        <button class={{ on: tab === 'crop' }} aria-pressed={tab === 'crop'} onclick={() => show('crop')}><Icon name="crop" size={18} />{t.crop}</button>
        <button class={{ on: tab === 'cut' }} aria-pressed={tab === 'cut'} onclick={() => show('cut')}><Icon name="cut" size={18} />{t.cutOut}</button>
        <button class={{ on: tab === 'tpl' }} aria-pressed={tab === 'tpl'} onclick={() => show('tpl')}><Icon name="template" size={18} />{t.templates}</button>
      </div>
      <button class="icon" onclick={turn} aria-label={t.rotate} title={t.rotate}><Icon name="rotate" /></button>
      <button class="icon" onclick={() => (edits = flip($state.snapshot(edits), item, 'h'))} aria-label={t.flipH} title={t.flipH}><Icon name="flipH" /></button>
      <button class="icon" onclick={() => (edits = flip($state.snapshot(edits), item, 'v'))} aria-label={t.flipV} title={t.flipV}><Icon name="flipV" /></button>
    </div>
  </footer>
</dialog>

<style>
  dialog { width: 100vw; height: 100dvh; max-width: none; max-height: none; border: 0; padding: 0; margin: 0; background: var(--bg); color: var(--text); }
  dialog[open] { display: grid; grid-template-rows: auto minmax(0, 1fr) auto; }
  header { display: flex; align-items: center; gap: 8px; padding: calc(6px + env(safe-area-inset-top)) 12px 6px 6px; border-bottom: 1px solid var(--line); }
  .size { flex: 1; font-variant-numeric: tabular-nums; }
  .bad { color: var(--accent-text); }
  .stagewrap { position: relative; min-height: 0; background: var(--stage); }
  .stage { position: absolute; inset: 0 0 56px; overflow: auto; display: flex; overscroll-behavior: contain; }
  .pad { margin: auto; flex: none; }
  .img { position: relative; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  .img canvas { width: 100%; height: 100%; display: block; background: var(--checker) 0 0 / 16px 16px #fff; }
  .wait { position: absolute; inset: 0; display: grid; place-items: center; color: #333; margin: 0; }
  .clip { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
  .shade { position: absolute; box-shadow: 0 0 0 99999px #000a; }

  .frame { position: absolute; outline: 2px solid #fff; cursor: move; touch-action: none;
    background: linear-gradient(#fff5, #fff5) 33.33% 0 / 1px 100% no-repeat, linear-gradient(#fff5, #fff5) 66.67% 0 / 1px 100% no-repeat,
      linear-gradient(#fff5, #fff5) 0 33.33% / 100% 1px no-repeat, linear-gradient(#fff5, #fff5) 0 66.67% / 100% 1px no-repeat; }
  /* A full-size frame cannot be moved, so let swipes scroll instead. */
  .frame.full { pointer-events: none; }
  .h { position: absolute; touch-action: none; pointer-events: auto; }
  .n, .s { left: 0; right: 0; height: 28px; cursor: ns-resize; }
  .e, .w { top: 0; bottom: 0; width: 28px; cursor: ew-resize; }
  .n { top: -16px; } .s { bottom: -16px; } .w { left: -16px; } .e { right: -16px; }
  .h.corner { width: 44px; height: 44px; inset: auto; }
  .h.nw { top: -22px; left: -22px; cursor: nwse-resize; } .h.se { bottom: -22px; right: -22px; cursor: nwse-resize; }
  .h.ne { top: -22px; right: -22px; cursor: nesw-resize; } .h.sw { bottom: -22px; left: -22px; cursor: nesw-resize; }
  .corner::after { content: ''; position: absolute; inset: 14px; border-radius: 50%; background: var(--accent-2); border: 2px solid #fff; }
  .n::after, .s::after, .e::after, .w::after { content: ''; position: absolute; background: #fff; border-radius: 3px; }
  .n::after, .s::after { width: 28px; height: 5px; left: calc(50% - 14px); }
  .e::after, .w::after { height: 28px; width: 5px; top: calc(50% - 14px); }
  .n::after { top: 13px; } .s::after { bottom: 13px; } .w::after { left: 13px; } .e::after { right: 13px; }

  .cut { position: absolute; pointer-events: none; background: repeating-linear-gradient(45deg, #000b 0 8px, #333b 8px 16px); }
  .cut.live { pointer-events: auto; }
  .cut.on { z-index: 1; }
  .body { position: absolute; inset: 0; cursor: move; touch-action: none; }
  .edge { position: absolute; touch-action: none; }
  .edge::before { content: ''; position: absolute; background: var(--accent-2); }
  .edge::after { content: ''; position: absolute; width: 16px; height: 16px; border-radius: 50%; background: var(--accent-2); border: 2px solid #fff; }
  .cut:not(.on) .edge::after { display: none; }
  /* Touch areas sit outside the strip so each edge of a thin strip can still be dragged. */
  .row .edge { left: 0; right: 0; height: 32px; cursor: ns-resize; }
  .row .start { top: -26px; } .row .end { bottom: -26px; }
  .row .edge::before { left: 0; right: 0; height: 2px; }
  .row .edge::after { left: calc(50% - 10px); }
  .row .start::before { bottom: 5px; } .row .end::before { top: 5px; }
  .row .start::after { bottom: -4px; } .row .end::after { top: -4px; }
  .col .edge { top: 0; bottom: 0; width: 32px; cursor: ew-resize; }
  .col .start { left: -26px; } .col .end { right: -26px; }
  .col .edge::before { top: 0; bottom: 0; width: 2px; }
  .col .edge::after { top: calc(50% - 10px); }
  .col .start::before { right: 5px; } .col .end::before { left: 5px; }
  .col .start::after { right: -4px; } .col .end::after { left: -4px; }

  .zoom { position: absolute; bottom: 8px; left: 50%; transform: translateX(-50%); width: max-content; display: flex; background: #1b1b1aee; border-radius: 99px; overflow: hidden; z-index: 3; }
  .zoom button { min-width: 44px; height: 40px; display: grid; place-items: center; font-size: 13px; }
  .zoom .pct { font-variant-numeric: tabular-nums; min-width: 52px; }
  .zoom .eye { display: flex; gap: 6px; align-items: center; padding: 0 14px 0 12px; border-left: 1px solid var(--line); }
  .zoom .eye.on { background: var(--accent); }

  footer { padding: 10px 12px calc(10px + env(safe-area-inset-bottom)); display: grid; gap: 10px; border-top: 1px solid var(--line); background: var(--panel); }
  .opts { min-height: 88px; display: grid; gap: 8px; align-content: start; }
  .chips { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; }
  .nums { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; max-width: 520px; }
  .nums.two { grid-template-columns: repeat(2, 1fr); max-width: 300px; }
  .nums label { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--muted); }
  .nums input { width: 100%; min-width: 0; }
  .name { display: flex; gap: 8px; align-items: center; }
  .name input { flex: 1; min-width: 0; max-width: 320px; }
  .hint.bad { color: var(--accent-text); }
  .hint { margin: 0; color: var(--muted); font-size: 14px; line-height: 1.45; }
  .tools { display: flex; align-items: center; gap: 2px; }
  .tools .seg { flex: 1; max-width: 380px; margin-right: auto; }
  @media (min-width: 900px) {
    footer { grid-template-columns: auto 1fr; align-items: center; }
    .tools { order: -1; gap: 6px; } .tools .seg { width: 370px; }
    .opts { min-height: 0; display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px 20px; }
  }
  @media (max-width: 420px) {
    .nums label { display: grid; gap: 2px; }
    .opts { min-height: 104px; }
    .tools .seg button { padding: 0 5px; font-size: 14px; }
    .tools .seg :global(svg) { display: none; }
  }
</style>
