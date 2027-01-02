import { batches, outputGroups, planExport, type ExportPlan, type Limits } from './geometry'
import { canEncodeWebp, getLimits, itemSize, renderExport, type Format, type Item, type Settings } from './image'

const FORMAT_KEY = 'cl-image-format'
export const DEFAULT_QUALITY = 92

export function savedFormat(): Format {
  const f = localStorage.getItem(FORMAT_KEY)
  return f === 'png' || (f === 'webp' && canEncodeWebp()) ? f : 'jpeg'
}

export const rememberFormat = (f: Format) => localStorage.setItem(FORMAT_KEY, f)

function stamp() {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds())
}

/** One plan per output image: a single one when combining, otherwise one for each item. */
export const planAll = (items: Item[], s: Settings, scale: number, limits: Limits, mode: 'shrink' | 'split') =>
  outputGroups(items.map(itemSize), s.separate).map((sizes) => planExport(sizes, s, scale, limits, mode))

/** plans must come from planAll with the same items and settings. */
export async function makeFiles(
  items: Item[], s: Settings, plans: ExportPlan[], format: Format, quality: number, cancelled = () => false,
): Promise<File[]> {
  const blobs: Blob[] = []
  for (const [i, group] of outputGroups(items, s.separate).entries()) {
    if (cancelled()) return []
    blobs.push(...(await renderExport(group, s, plans[i], format, quality / 100, cancelled)))
  }
  const name = 'cl-image-' + stamp()
  const ext = format === 'jpeg' ? 'jpg' : format
  const digits = String(blobs.length).length // keeps the order when sorted by name
  return blobs.map((b, i) =>
    new File([b], name + (blobs.length > 1 ? '-' + String(i + 1).padStart(digits, '0') : '') + '.' + ext, { type: b.type }))
}

/** Full-size files in the last used format, shrunk if the device cannot handle them. */
export async function quickFiles(items: Item[], s: Settings) {
  const format = savedFormat()
  const plans = planAll(items, s, 1, getLimits(format), 'shrink')
  return { plans, files: await makeFiles(items, s, plans, format, DEFAULT_QUALITY) }
}

export const canShareImages = () =>
  !!navigator.canShare?.({ files: [new File(['x'], 'x.png', { type: 'image/png' })] })

/** Chrome refuses to share more than 10 files or 50 MB at once. */
export const shareBatches = (files: File[]) => batches(files, 10, 50 * 1024 * 1024)

/** Last file first. The numbered names stay in place, so order and names are both reversed. */
export const reversed = (files: File[]) =>
  files.map((f, i) => {
    const from = files[files.length - 1 - i]
    return new File([from], f.name, { type: from.type })
  })

/** expired: the browser wants a fresh tap because creating the image took too long. */
export async function shareFiles(files: File[], s: Settings): Promise<'ok' | 'cancelled' | 'expired' | 'failed'> {
  try {
    await navigator.share({ files: s.separate && s.reverseShare ? reversed(files) : files })
    return 'ok'
  } catch (e) {
    const { name } = e as Error
    return name === 'AbortError' ? 'cancelled' : name === 'NotAllowedError' ? 'expired' : 'failed'
  }
}
