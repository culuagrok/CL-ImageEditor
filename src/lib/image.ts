import {
  layout, orientedSize, pieces, toSource,
  type Edits, type ExportPlan, type LayoutSettings, type Limits, type Range, type Rect, type Size,
} from './geometry'

export interface Item {
  id: string
  name: string
  blob: Blob
  /** Source image size. */
  w: number
  h: number
  edits: Edits
  /** Downscaled copy for previews; the source is only decoded for editing and export. */
  preview: HTMLCanvasElement
}

export interface Settings extends LayoutSettings {
  bg: string
  /** Every image becomes its own file instead of being combined. */
  separate: boolean
  /** Share separate files last to first, for apps such as Zalo that show them backwards. */
  reverseShare: boolean
}
export type Format = 'png' | 'jpeg' | 'webp'

export const TRANSPARENT = 'transparent'

/** crypto.randomUUID needs HTTPS; avoiding it keeps testing over a LAN possible. */
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
const PREVIEW_AREA = 1_500_000

export interface Decoded extends Size { src: CanvasImageSource; close(): void }

export async function decode(blob: Blob): Promise<Decoded> {
  try {
    const b = await createImageBitmap(blob)
    return { src: b, w: b.width, h: b.height, close: () => b.close() }
  } catch {
    // SVG and a few other formats only decode through an img element.
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.src = url
    try {
      await img.decode()
      if (!img.naturalWidth) throw new Error('no size')
    } catch (e) {
      URL.revokeObjectURL(url)
      throw e
    }
    return { src: img, w: img.naturalWidth, h: img.naturalHeight, close: () => URL.revokeObjectURL(url) }
  }
}

export function makeCanvas(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w))
  canvas.height = Math.max(1, Math.round(h))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not create canvas')
  ctx.imageSmoothingQuality = 'high'
  return { canvas, ctx }
}

export async function makePreview(blob: Blob) {
  const d = await decode(blob)
  const k = Math.min(1, Math.sqrt(PREVIEW_AREA / (d.w * d.h)))
  const { canvas, ctx } = makeCanvas(d.w * k, d.h * k)
  ctx.drawImage(d.src, 0, 0, canvas.width, canvas.height)
  d.close()
  return { w: d.w, h: d.h, preview: canvas }
}

/**
 * Draws the edited image into dest (integer coordinates).
 * drawn is the real size of src, which may be smaller than the full source image.
 */
export function drawEdited(
  ctx: CanvasRenderingContext2D, src: CanvasImageSource, drawn: Size, full: Size, e: Edits, dest: Rect,
) {
  const p = pieces(full, e)
  if (!p.w || !p.h) return
  const kx = drawn.w / full.w
  const ky = drawn.h / full.h
  const spans = (ranges: Range[], sum: number, from: number, size: number) => {
    let acc = 0
    return ranges.map((r) => {
      const a = from + Math.round((acc / sum) * size)
      acc += r.end - r.start
      return { ...r, a, b: from + Math.round((acc / sum) * size) }
    })
  }
  const cols = spans(p.cols, p.w, dest.x, dest.w)
  const rows = spans(p.rows, p.h, dest.y, dest.h)
  const { r, f } = e.orient
  for (const row of rows) {
    for (const col of cols) {
      const w = col.b - col.a
      const h = row.b - row.a
      if (!w || !h) continue
      const s = toSource(
        { x: col.start, y: row.start, w: col.end - col.start, h: row.end - row.start }, e.orient, full,
      )
      ctx.save()
      ctx.translate(col.a + w / 2, row.a + h / 2)
      ctx.rotate((r * Math.PI) / 2)
      if (f) ctx.scale(-1, 1)
      const [dw, dh] = r % 2 ? [h, w] : [w, h]
      ctx.drawImage(src, s.x * kx, s.y * ky, s.w * kx, s.h * ky, -dw / 2, -dh / 2, dw, dh)
      ctx.restore()
    }
  }
}

function fill(ctx: CanvasRenderingContext2D, color: string) {
  if (color === TRANSPARENT) return
  ctx.fillStyle = color
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
}

export const itemSize = (it: Item): Size => {
  const p = pieces(it, it.edits)
  return { w: p.w, h: p.h }
}

const sizeOf = (c: HTMLCanvasElement): Size => ({ w: c.width, h: c.height })

/** Draws one edited image, scaled down to fit max × max. */
export function drawThumb(canvas: HTMLCanvasElement, it: Item, max: number) {
  const z = itemSize(it)
  const k = Math.min(1, max / Math.max(z.w, z.h))
  canvas.width = Math.max(1, Math.round(z.w * k))
  canvas.height = Math.max(1, Math.round(z.h * k))
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  drawEdited(ctx, it.preview, sizeOf(it.preview), it, it.edits, { x: 0, y: 0, w: canvas.width, h: canvas.height })
}

export function drawPreview(canvas: HTMLCanvasElement, items: Item[], s: Settings, maxArea = 6_000_000) {
  const sizes = items.map(itemSize)
  const one = layout(sizes, s)
  if (!one.w || !one.h) return
  const k = Math.min(1, Math.sqrt(maxArea / (one.w * one.h)), 12_000 / Math.max(one.w, one.h))
  const l = layout(sizes, s, k)
  canvas.width = l.w
  canvas.height = l.h
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  fill(ctx, s.bg)
  items.forEach((it, i) => drawEdited(ctx, it.preview, sizeOf(it.preview), it, it.edits, l.rects[i]))
}

/** The whole image, rotated and flipped, as the backdrop of the editor. */
export function drawOriented(canvas: HTMLCanvasElement, d: Decoded, e: Edits) {
  const z = orientedSize(d, e.orient)
  const k = Math.min(1, Math.sqrt(8_000_000 / (z.w * z.h)))
  canvas.width = Math.max(1, Math.round(z.w * k))
  canvas.height = Math.max(1, Math.round(z.h * k))
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  drawEdited(ctx, d.src, d, d, { orient: e.orient, crop: null, cuts: [] }, {
    x: 0, y: 0, w: canvas.width, h: canvas.height,
  })
}

const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

let cachedArea = 0
function maxArea() {
  if (cachedArea) return cachedArea
  if (isIOS()) {
    // Older iOS stops at 4096 × 4096; draw slightly past that to find out which kind this is.
    cachedArea = 16_777_216
    try {
      const { canvas, ctx } = makeCanvas(4097, 4097)
      ctx.fillRect(4096, 4096, 1, 1)
      if (ctx.getImageData(4096, 4096, 1, 1).data[3]) cachedArea = 67_108_864
      canvas.width = canvas.height = 1
    } catch { /* keep the low limit */ }
  } else {
    cachedArea = matchMedia('(pointer: coarse)').matches ? 100_000_000 : 268_435_456
  }
  return cachedArea
}

export const getLimits = (format: Format): Limits => ({
  maxDim: format === 'webp' ? 16_383 : 32_767,
  maxArea: maxArea(),
})

export const canEncodeWebp = () => makeCanvas(1, 1).canvas.toDataURL('image/webp').startsWith('data:image/webp')

/** Chrome puts off toBlob for up to a second when no frames are being drawn, so keep requesting them. */
async function encode(canvas: HTMLCanvasElement, format: Format, quality: number) {
  let raf = 0
  const tick = () => { raf = requestAnimationFrame(tick) }
  tick()
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/' + format, quality))
  cancelAnimationFrame(raf)
  return blob
}

export async function renderExport(
  items: Item[], s: Settings, plan: ExportPlan, format: Format, quality: number, cancelled: () => boolean,
): Promise<Blob[]> {
  const vertical = s.direction === 'v'
  const out: Blob[] = []
  for (const part of plan.parts) {
    const len = part.end - part.start
    const { canvas, ctx } = makeCanvas(vertical ? plan.layout.w : len, vertical ? len : plan.layout.h)
    try {
      fill(ctx, format === 'jpeg' && s.bg === TRANSPARENT ? '#ffffff' : s.bg)
      ctx.translate(vertical ? 0 : -part.start, vertical ? -part.start : 0)
      for (const [i, it] of items.entries()) {
        const r = plan.layout.rects[i]
        const [a, b] = vertical ? [r.y, r.y + r.h] : [r.x, r.x + r.w]
        if (b <= part.start || a >= part.end) continue
        const d = await decode(it.blob)
        try {
          if (cancelled()) return []
          drawEdited(ctx, d.src, d, it, it.edits, r)
        } finally {
          d.close()
        }
      }
      const blob = await encode(canvas, format, quality)
      if (!blob) throw new Error('Image too large to encode')
      if (cancelled()) return []
      out.push(blob)
    } finally {
      canvas.width = canvas.height = 1 // free memory now, Safari holds on to canvases
    }
  }
  return out
}
