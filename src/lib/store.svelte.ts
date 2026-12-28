import * as db from './db'
import { noEdits, rotateCW } from './geometry'
import { makePreview, uid, type Item, type Settings } from './image'

const SETTINGS_KEY = 'cl-image-settings'

function loadSettings(): Settings {
  const base: Settings = { direction: 'v', fit: 'max', gap: 0, bg: '#ffffff' }
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') }
  } catch {
    return base
  }
}

interface Toast { text: string; action?: string; run?: () => void }

class Store {
  items = $state<Item[]>([])
  settings = $state<Settings>(loadSettings())
  /** Tiến độ đọc ảnh, null khi rảnh. */
  loading = $state<{ done: number; total: number } | null>(null)
  toast = $state<Toast | null>(null)
  ready = $state(false)

  #toastTimer = 0
  #saveTimer = 0
  #saving: Promise<void> = Promise.resolve()
  #queue: Promise<void> = Promise.resolve()
  #sortedAsc = false
  #saveFailed = false

  notify(text: string, action?: string, run?: () => void) {
    clearTimeout(this.#toastTimer)
    this.toast = { text, action, run }
    this.#toastTimer = window.setTimeout(() => (this.toast = null), action ? 7000 : 4000)
  }

  add(files: File[]) {
    const images = files.filter((f) => f.type.startsWith('image/') || /\.(heic|heif|avif)$/i.test(f.name))
    if (!images.length) {
      if (files.length) this.notify('Tệp vừa chọn không phải là ảnh')
      return
    }
    this.loading = { done: this.loading?.done ?? 0, total: (this.loading?.total ?? 0) + images.length }
    // Đọc lần lượt để không tốn bộ nhớ khi chọn nhiều ảnh lớn.
    this.#queue = this.#queue.then(async () => {
      const failed: string[] = []
      for (const f of images) {
        try {
          const info = await makePreview(f)
          this.items.push({ id: uid(), name: f.name || 'Ảnh dán', blob: f, edits: noEdits(), ...info })
        } catch {
          failed.push(f.name)
        }
        if (this.loading) this.loading.done++
      }
      if (this.loading && this.loading.done >= this.loading.total) this.loading = null
      if (failed.length) this.notify('Trình duyệt không đọc được: ' + failed.join(', '))
    })
  }

  async restore() {
    try {
      for (const s of await db.load()) {
        try {
          this.items.push({ ...s, ...(await makePreview(s.blob)) })
        } catch { /* ảnh hỏng thì bỏ qua */ }
      }
    } catch { /* chế độ ẩn danh có thể chặn IndexedDB */ }
    this.ready = true
  }

  /** Gọi trong $effect: đọc các trường cần lưu rồi ghi sau một nhịp. */
  persist() {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings))
    const meta = this.items.map((it) => ({ id: it.id, name: it.name, edits: $state.snapshot(it.edits) }))
    const blobs = new Map(this.items.map((it) => [it.id, it.blob]))
    if (!this.ready) return
    clearTimeout(this.#saveTimer)
    this.#saveTimer = window.setTimeout(() => {
      this.#saving = this.#saving
        .then(() => db.save(meta, blobs))
        .catch(() => {
          if (!this.#saveFailed) this.notify('Không lưu tạm được, đóng tab sẽ mất danh sách ảnh')
          this.#saveFailed = true
        })
    }, 400)
  }

  move(from: number, to: number) {
    if (to < 0 || to >= this.items.length || from === to) return
    const next = [...this.items]
    next.splice(to, 0, ...next.splice(from, 1))
    this.items = next
  }

  sort() {
    this.#sortedAsc = !this.#sortedAsc
    const dir = this.#sortedAsc ? 1 : -1
    const cmp = new Intl.Collator('vi', { numeric: true }).compare
    this.items = [...this.items].sort((a, b) => dir * cmp(a.name, b.name))
    this.notify(this.#sortedAsc ? 'Đã xếp A → Z' : 'Đã xếp Z → A')
  }

  rotate(it: Item) {
    it.edits = rotateCW($state.snapshot(it.edits), { w: it.w, h: it.h })
  }

  remove(it: Item) {
    const at = this.items.findIndex((x) => x.id === it.id)
    this.items = this.items.filter((x) => x.id !== it.id)
    this.notify('Đã xoá ' + it.name, 'Hoàn tác', () => {
      const next = [...this.items]
      next.splice(at, 0, it)
      this.items = next
    })
  }

  clear() {
    const before = this.items
    this.items = []
    this.notify('Đã xoá ' + before.length + ' ảnh', 'Hoàn tác', () => (this.items = [...before, ...this.items]))
  }
}

export const store = new Store()
