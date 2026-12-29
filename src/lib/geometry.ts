// Pure geometry, no DOM. Crop and cut coordinates are pixels of the image AFTER rotating and flipping.

export interface Rect { x: number; y: number; w: number; h: number }
/** Flip horizontally first (f), then rotate r × 90° clockwise. */
export interface Orient { r: number; f: boolean }
/** A strip to remove. row: horizontal strip (y range), col: vertical strip (x range). */
export interface Cut { id: string; axis: 'row' | 'col'; start: number; end: number }
export interface Edits { orient: Orient; crop: Rect | null; cuts: Cut[] }
export interface Range { start: number; end: number }
export interface Size { w: number; h: number }
export interface Limits { maxDim: number; maxArea: number }

export type Direction = 'v' | 'h'
export type Fit = 'max' | 'min' | 'none'
export interface LayoutSettings { direction: Direction; fit: Fit; gap: number }
export interface Layout extends Size { rects: Rect[] }

export const noEdits = (): Edits => ({ orient: { r: 0, f: false }, crop: null, cuts: [] })

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

export function orientedSize(src: Size, o: Orient): Size {
  return o.r % 2 ? { w: src.h, h: src.w } : { w: src.w, h: src.h }
}

function rotateRect(r: Rect, size: Size): Rect {
  return { x: size.h - r.y - r.h, y: r.x, w: r.h, h: r.w }
}

/** Maps a rect on the oriented image back to the source image. */
export function toSource(rect: Rect, o: Orient, src: Size): Rect {
  let size = orientedSize(src, o)
  let out = rect
  for (let i = 0; i < (4 - o.r) % 4; i++) {
    out = rotateRect(out, size)
    size = { w: size.h, h: size.w }
  }
  return o.f ? { ...out, x: src.w - out.x - out.w } : out
}

export function rotateCW(e: Edits, src: Size): Edits {
  const size = orientedSize(src, e.orient)
  return {
    orient: { r: (e.orient.r + 1) % 4, f: e.orient.f },
    crop: e.crop && rotateRect(e.crop, size),
    cuts: e.cuts.map((c) =>
      c.axis === 'row'
        ? { ...c, axis: 'col', start: size.h - c.end, end: size.h - c.start }
        : { ...c, axis: 'row' },
    ),
  }
}

/** Flips the image as seen: h = left/right, v = top/bottom. */
export function flip(e: Edits, src: Size, dir: 'h' | 'v'): Edits {
  const size = orientedSize(src, e.orient)
  const { r, f } = e.orient
  const axis = dir === 'h' ? 'col' : 'row'
  const len = dir === 'h' ? size.w : size.h
  const crop = e.crop && { ...e.crop }
  if (crop) {
    if (dir === 'h') crop.x = size.w - crop.x - crop.w
    else crop.y = size.h - crop.y - crop.h
  }
  return {
    orient: { r: (dir === 'h' ? 4 - r : 6 - r) % 4, f: !f },
    crop,
    cuts: e.cuts.map((c) => (c.axis === axis ? { ...c, start: len - c.end, end: len - c.start } : c)),
  }
}

/** What is left of [start, end] after removing the cuts. */
export function keep(start: number, end: number, cuts: Range[]): Range[] {
  const out: Range[] = []
  let pos = start
  for (const c of [...cuts].sort((a, b) => a.start - b.start)) {
    if (c.end <= pos) continue
    if (c.start >= end) break
    if (c.start > pos) out.push({ start: pos, end: c.start })
    pos = c.end
  }
  if (pos < end) out.push({ start: pos, end })
  return out
}

export interface Template { id: string; name: string; w: number; h: number; edits: Edits }

/**
 * Carries the edits of a template over to another image. Scales by width and measures from the top,
 * because screenshots usually differ in height only. Returns null if nothing would be left.
 */
export function applyTemplate(tpl: Pick<Template, 'w' | 'h' | 'edits'>, src: Size): Edits | null {
  const from = orientedSize(tpl, tpl.edits.orient)
  const to = orientedSize(src, tpl.edits.orient)
  const k = to.w / from.w
  const map = (v: number, a: number, b: number) => (v >= a ? b : Math.min(b, Math.round(v * k)))
  const mx = (v: number) => map(v, from.w, to.w)
  const my = (v: number) => map(v, from.h, to.h)
  const c = tpl.edits.crop
  const crop = c && { x: mx(c.x), y: my(c.y), w: mx(c.x + c.w) - mx(c.x), h: my(c.y + c.h) - my(c.y) }
  const cuts = tpl.edits.cuts
    .map((q) => (q.axis === 'row' ? { ...q, start: my(q.start), end: my(q.end) } : { ...q, start: mx(q.start), end: mx(q.end) }))
    .filter((q) => q.end > q.start)
  const out: Edits = { orient: { ...tpl.edits.orient }, crop, cuts }
  const p = pieces(src, out)
  return p.w > 0 && p.h > 0 ? out : null
}

const total = (rs: Range[]) => rs.reduce((n, r) => n + r.end - r.start, 0)

export interface Pieces extends Size { cols: Range[]; rows: Range[] }

/** The parts that are kept, and the size after editing. */
export function pieces(src: Size, e: Edits): Pieces {
  const size = orientedSize(src, e.orient)
  const c = e.crop ?? { x: 0, y: 0, ...size }
  const cols = keep(c.x, c.x + c.w, e.cuts.filter((k) => k.axis === 'col'))
  const rows = keep(c.y, c.y + c.h, e.cuts.filter((k) => k.axis === 'row'))
  return { cols, rows, w: total(cols), h: total(rows) }
}

/** Lays images out side by side. Every edge is an integer so there are no seams. */
export function layout(sizes: Size[], s: LayoutSettings, scale = 1): Layout {
  if (!sizes.length) return { w: 0, h: 0, rects: [] }
  const vertical = s.direction === 'v'
  const crossOf = (z: Size) => (vertical ? z.w : z.h)
  const mainOf = (z: Size) => (vertical ? z.h : z.w)
  const all = sizes.map(crossOf)
  const cross = s.fit === 'min' ? Math.min(...all) : Math.max(...all)
  const crossPx = Math.max(1, Math.round(cross * scale))
  const gap = Math.round(s.gap * scale)
  let pos = 0
  const rects = sizes.map((z, i) => {
    if (i) pos += gap
    const k = s.fit === 'none' ? scale : crossPx / crossOf(z)
    const c = s.fit === 'none' ? Math.min(crossPx, Math.max(1, Math.round(crossOf(z) * k))) : crossPx
    const m = Math.max(1, Math.round(mainOf(z) * k))
    const off = Math.floor((crossPx - c) / 2)
    const rect = vertical ? { x: off, y: pos, w: c, h: m } : { x: pos, y: off, w: m, h: c }
    pos += m
    return rect
  })
  return vertical ? { w: crossPx, h: pos, rects } : { w: pos, h: crossPx, rects }
}

export const fits = (z: Size, l: Limits) => z.w <= l.maxDim && z.h <= l.maxDim && z.w * z.h <= l.maxArea

export interface ExportPlan { layout: Layout; parts: Range[]; scale: number; exceeds: boolean }

/** Decides whether to export one file, shrink, or split when the canvas limits are exceeded. */
export function planExport(
  sizes: Size[], s: LayoutSettings, scale: number, limits: Limits, mode: 'shrink' | 'split',
): ExportPlan {
  const vertical = s.direction === 'v'
  const mainLen = (l: Size) => (vertical ? l.h : l.w)
  const crossLen = (l: Size) => (vertical ? l.w : l.h)
  let full = layout(sizes, s, scale)
  if (fits(full, limits)) return { layout: full, parts: [{ start: 0, end: mainLen(full) }], scale, exceeds: false }

  if (mode === 'shrink') {
    while (!fits(full, limits)) {
      scale *= Math.min(0.995, limits.maxDim / full.w, limits.maxDim / full.h, Math.sqrt(limits.maxArea / (full.w * full.h)))
      full = layout(sizes, s, scale)
    }
    return { layout: full, parts: [{ start: 0, end: mainLen(full) }], scale, exceeds: true }
  }

  while (crossLen(full) > limits.maxDim) {
    scale *= Math.min(0.995, limits.maxDim / crossLen(full))
    full = layout(sizes, s, scale)
  }
  const maxLen = Math.max(1, Math.min(limits.maxDim, Math.floor(limits.maxArea / crossLen(full))))
  const ranges = full.rects.map((r) => (vertical ? { start: r.y, end: r.y + r.h } : { start: r.x, end: r.x + r.w }))
  const end = mainLen(full)
  const parts: Range[] = []
  let start = 0
  while (end - start > maxLen) {
    // Prefer breaking between images; only slice through an image that is too long by itself.
    const last = ranges.findLastIndex((r) => r.end > start && r.end <= start + maxLen)
    if (last >= 0) {
      parts.push({ start, end: ranges[last].end })
      start = ranges[last + 1].start
    } else {
      parts.push({ start, end: start + maxLen })
      start += maxLen
    }
  }
  parts.push({ start, end })
  return { layout: full, parts, scale, exceeds: true }
}

/** One group per output image: everything joined, or each image on its own. */
export const outputGroups = <T>(list: T[], separate: boolean): T[][] => (separate ? list.map((x) => [x]) : [list])

/** Splits a list into runs that stay within a count and a total size. An oversized entry gets its own run. */
export function batches<T extends { size: number }>(list: T[], maxCount: number, maxSize: number): T[][] {
  const out: T[][] = []
  let sum = 0
  for (const x of list) {
    const last = out.at(-1)
    if (last && last.length < maxCount && sum + x.size <= maxSize) {
      last.push(x)
      sum += x.size
    } else {
      out.push([x])
      sum = x.size
    }
  }
  return out
}

/** Largest crop with the given ratio, as close to the old center as possible. */
export function cropToRatio(from: Rect, size: Size, ratio: number): Rect {
  const w = Math.max(1, Math.round(Math.min(size.w, size.h * ratio)))
  const h = Math.max(1, Math.round(Math.min(size.h, size.w / ratio)))
  return {
    x: Math.round(clamp(from.x + from.w / 2 - w / 2, 0, size.w - w)),
    y: Math.round(clamp(from.y + from.h / 2 - h / 2, 0, size.h - h)),
    w, h,
  }
}

/** Drags one handle (n, s, e, w, ne, ...) of the crop frame. */
export function resizeCrop(
  s: Rect, handle: string, dx: number, dy: number, size: Size, ratio: number | null, min = 16,
): Rect {
  const minW = Math.min(min, size.w)
  const minH = Math.min(min, size.h)
  let l = s.x, t = s.y, r = s.x + s.w, b = s.y + s.h
  const W = handle.includes('w'), E = handle.includes('e'), N = handle.includes('n'), S = handle.includes('s')
  if (W) l = clamp(l + dx, 0, Math.max(0, r - minW))
  if (E) r = clamp(r + dx, Math.min(size.w, l + minW), size.w)
  if (N) t = clamp(t + dy, 0, Math.max(0, b - minH))
  if (S) b = clamp(b + dy, Math.min(size.h, t + minH), size.h)

  if (ratio) {
    let w = r - l
    if (!W && !E) w = (b - t) * ratio
    else if (N || S) w = Math.max(w, (b - t) * ratio)
    let h = w / ratio
    const cx = s.x + s.w / 2, cy = s.y + s.h / 2
    const maxW = W ? s.x + s.w : E ? size.w - s.x : 2 * Math.min(cx, size.w - cx)
    const maxH = N ? s.y + s.h : S ? size.h - s.y : 2 * Math.min(cy, size.h - cy)
    const k = Math.min(1, maxW / w, maxH / h)
    w *= k
    h *= k
    l = W ? s.x + s.w - w : E ? s.x : cx - w / 2
    t = N ? s.y + s.h - h : S ? s.y : cy - h / 2
    r = l + w
    b = t + h
  }
  const x = clamp(Math.round(l), 0, size.w - 1)
  const y = clamp(Math.round(t), 0, size.h - 1)
  return { x, y, w: clamp(Math.round(r) - x, 1, size.w - x), h: clamp(Math.round(b) - y, 1, size.h - y) }
}
