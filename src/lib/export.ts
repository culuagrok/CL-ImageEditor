import { planExport, type ExportPlan } from './geometry'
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

export async function makeFiles(
  items: Item[], s: Settings, plan: ExportPlan, format: Format, quality: number, cancelled = () => false,
): Promise<File[]> {
  const blobs = await renderExport(items, s, plan, format, quality / 100, cancelled)
  const name = 'cl-image-' + stamp()
  const ext = format === 'jpeg' ? 'jpg' : format
  return blobs.map((b, i) => new File([b], name + (blobs.length > 1 ? '-' + (i + 1) : '') + '.' + ext, { type: b.type }))
}

/** Một file cỡ gốc theo định dạng dùng lần trước, tự thu nhỏ nếu máy không xuất nổi. */
export async function quickFiles(items: Item[], s: Settings) {
  const format = savedFormat()
  const plan = planExport(items.map(itemSize), s, 1, getLimits(format), 'shrink')
  return { plan, files: await makeFiles(items, s, plan, format, DEFAULT_QUALITY) }
}

export const canShareImages = () =>
  !!navigator.canShare?.({ files: [new File(['x'], 'x.png', { type: 'image/png' })] })

/** expired: trình duyệt đòi một cú chạm mới vì tạo ảnh quá lâu. */
export async function shareFiles(files: File[]): Promise<'ok' | 'expired' | 'failed'> {
  try {
    await navigator.share({ files })
    return 'ok'
  } catch (e) {
    const { name } = e as Error
    return name === 'AbortError' ? 'ok' : name === 'NotAllowedError' ? 'expired' : 'failed'
  }
}
