import { describe, expect, it } from 'vitest'
import {
  applyTemplate, batches, cropToRatio, fits, flip, keep, layout, noEdits, outputGroups, pieces, planExport, resizeCrop, rotateCW, toSource,
  type Edits,
} from './geometry'

const src = { w: 100, h: 200 }
const edited = (): Edits => ({
  orient: { r: 0, f: false },
  crop: { x: 10, y: 20, w: 50, h: 100 },
  cuts: [{ id: 'a', axis: 'row', start: 40, end: 60 }],
})

/** The source area that is really kept, whatever the orientation. */
const sourceArea = (e: Edits) => {
  const p = pieces(src, e)
  return p.cols
    .flatMap((c) => p.rows.map((r) =>
      toSource({ x: c.start, y: r.start, w: c.end - c.start, h: r.end - r.start }, e.orient, src)))
    .sort((a, b) => a.y - b.y || a.x - b.x)
}

describe('rotate and flip', () => {
  it('keeps the selected source area', () => {
    const base = sourceArea(edited())
    let e = edited()
    const steps = [
      (x: Edits) => rotateCW(x, src), (x: Edits) => flip(x, src, 'h'), (x: Edits) => rotateCW(x, src),
      (x: Edits) => flip(x, src, 'v'), (x: Edits) => rotateCW(x, src), (x: Edits) => flip(x, src, 'h'),
    ]
    for (const step of steps) {
      e = step(e)
      expect(sourceArea(e)).toEqual(base)
    }
  })
  it('returns to the start after 4 rotations or 2 flips', () => {
    let e = edited()
    for (let i = 0; i < 4; i++) e = rotateCW(e, src)
    expect(e).toEqual(edited())
    for (const d of ['h', 'v'] as const) {
      const once = rotateCW(edited(), src)
      expect(flip(flip(once, src, d), src, d)).toEqual(once)
    }
  })
})

describe('cut out', () => {
  it('merges overlapping cuts and cuts past the edge', () => {
    expect(keep(0, 100, [{ start: 30, end: 50 }, { start: 40, end: 60 }, { start: 90, end: 120 }]))
      .toEqual([{ start: 0, end: 30 }, { start: 60, end: 90 }])
    expect(keep(0, 100, [{ start: 0, end: 100 }])).toEqual([])
  })
  it('combines with crop when measuring', () => {
    expect(pieces(src, edited())).toMatchObject({ w: 50, h: 80 })
    expect(pieces(src, noEdits())).toMatchObject({ w: 100, h: 200 })
  })
})

describe('templates', () => {
  const tpl = {
    w: 1080, h: 2400,
    edits: {
      orient: { r: 0, f: false }, crop: { x: 0, y: 130, w: 1080, h: 1600 },
      cuts: [{ id: 'a', axis: 'row' as const, start: 905, end: 1130 }],
    },
  }
  it('keeps the edits for an image of the same size', () => {
    expect(applyTemplate(tpl, { w: 1080, h: 2400 })).toEqual(tpl.edits)
  })
  it('scales by width', () => {
    expect(applyTemplate(tpl, { w: 540, h: 1200 })).toMatchObject({ crop: { x: 0, y: 65, w: 540, h: 800 }, cuts: [{ start: 453, end: 565 }] })
  })
  it('keeps a crop that touches the bottom at the bottom of a taller image', () => {
    const t = { ...tpl, edits: { ...tpl.edits, crop: { x: 0, y: 130, w: 1080, h: 2270 } } }
    expect(applyTemplate(t, { w: 1080, h: 3000 })!.crop).toEqual({ x: 0, y: 130, w: 1080, h: 2870 })
  })
  it('rejects an image that is too short', () => {
    expect(applyTemplate(tpl, { w: 1080, h: 100 })).toBeNull()
  })
})

describe('combine', () => {
  const sizes = [{ w: 100, h: 200 }, { w: 50, h: 50 }]
  it('vertical, matching the widest', () => {
    expect(layout(sizes, { direction: 'v', fit: 'max', gap: 10 })).toEqual({
      w: 100, h: 310, rects: [{ x: 0, y: 0, w: 100, h: 200 }, { x: 0, y: 210, w: 100, h: 100 }],
    })
  })
  it('horizontal, matching the shortest', () => {
    expect(layout(sizes, { direction: 'h', fit: 'min', gap: 0 })).toMatchObject({ w: 75, h: 50 })
  })
  it('centers images that keep their size', () => {
    expect(layout(sizes, { direction: 'v', fit: 'none', gap: 0 }).rects[1]).toEqual({ x: 25, y: 200, w: 50, h: 50 })
  })
})

describe('separate files', () => {
  it('joins everything or keeps each image on its own', () => {
    expect(outputGroups([1, 2, 3], false)).toEqual([[1, 2, 3]])
    expect(outputGroups([1, 2, 3], true)).toEqual([[1], [2], [3]])
  })
  it('batches by count and total size, in order', () => {
    const files = [4, 4, 4, 20, 1, 1, 1, 1].map((size) => ({ size }))
    expect(batches(files, 3, 10).map((b) => b.map((f) => f.size))).toEqual([[4, 4], [4], [20], [1, 1, 1], [1]])
    expect(batches([], 3, 10)).toEqual([])
  })
})

describe('canvas limits', () => {
  const s = { direction: 'v', fit: 'max', gap: 10 } as const
  const shots = Array.from({ length: 10 }, () => ({ w: 1080, h: 2400 }))
  const ios = { maxDim: 32767, maxArea: 16777216 }
  it('shrinks to just fit', () => {
    const p = planExport(shots, s, 1, ios, 'shrink')
    expect(p.exceeds).toBe(true)
    expect(fits(p.layout, ios)).toBe(true)
    expect(p.layout.w * p.layout.h).toBeGreaterThan(ios.maxArea * 0.97)
  })
  it('splits between two images', () => {
    const p = planExport(shots, s, 1, ios, 'split')
    expect(p.parts).toHaveLength(2)
    expect(p.parts[0]).toEqual({ start: 0, end: 6 * 2400 + 5 * 10 })
    expect(p.parts[1]).toEqual({ start: 6 * 2410, end: p.layout.h })
  })
  it('splits a single long image without losing pixels', () => {
    const p = planExport([{ w: 1000, h: 50000 }], s, 1, ios, 'split')
    expect(p.parts[0].start).toBe(0)
    expect(p.parts.at(-1)!.end).toBe(50000)
    p.parts.slice(1).forEach((q, i) => expect(q.start).toBe(p.parts[i].end))
  })
  it('exports one file when within limits', () => {
    expect(planExport(shots.slice(0, 2), s, 1, ios, 'split')).toMatchObject({ exceeds: false, scale: 1 })
  })
})

describe('crop frame', () => {
  const size = { w: 400, h: 300 }
  it('stays inside the image', () => {
    expect(resizeCrop({ x: 10, y: 10, w: 100, h: 100 }, 'nw', -99, -99, size, null)).toEqual({ x: 0, y: 0, w: 110, h: 110 })
  })
  it('keeps the ratio on every handle', () => {
    for (const h of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']) {
      const r = resizeCrop({ x: 100, y: 100, w: 160, h: 90 }, h, 57, -43, size, 16 / 9)
      expect(Math.abs(r.w / r.h - 16 / 9)).toBeLessThan(0.05)
      expect(r.x + r.w).toBeLessThanOrEqual(400)
      expect(r.y + r.h).toBeLessThanOrEqual(300)
    }
  })
  it('picks the largest frame for a ratio', () => {
    expect(cropToRatio({ x: 0, y: 0, w: 400, h: 300 }, size, 1)).toEqual({ x: 50, y: 0, w: 300, h: 300 })
  })
})
