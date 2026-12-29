import { applyTemplate, type Edits, type Template } from './geometry'
import { i18n } from './i18n.svelte'
import { uid, type Item } from './image'
import { store } from './store.svelte'

const KEY = 'cl-image-templates'

function load(): Template[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

class Templates {
  list = $state<Template[]>(load())

  #set(list: Template[]) {
    this.list = list
    localStorage.setItem(KEY, JSON.stringify(list))
  }

  suggestName() {
    let n = this.list.length + 1
    while (this.list.some((x) => x.name === i18n.t.template + ' ' + n)) n++
    return i18n.t.template + ' ' + n
  }

  /** Stores only coordinates and a name, never the image. Reusing a name overwrites it. */
  save(name: string, item: Item, edits: Edits) {
    const old = this.list.find((x) => x.name === name)
    const next: Template = { id: old?.id ?? uid(), name, w: item.w, h: item.h, edits }
    const now = $state.snapshot(this.list)
    this.#set(old ? now.map((x) => (x.id === old.id ? next : x)) : [...now, next])
    store.notify(i18n.t.templateSaved(name))
  }

  remove(tpl: Template) {
    const before = $state.snapshot(this.list)
    this.#set(before.filter((x) => x.id !== tpl.id))
    store.notify(i18n.t.removed(tpl.name), i18n.t.undo, () => this.#set(before))
  }

  /** Applies to every image in the list. */
  applyAll(tpl: Template) {
    const before = new Map<string, Edits>()
    const t = $state.snapshot(tpl)
    for (const it of store.items) {
      const next = applyTemplate(t, it)
      if (!next) continue
      before.set(it.id, $state.snapshot(it.edits))
      it.edits = next
    }
    if (!before.size) return store.notify(i18n.t.templateMisfit)
    store.notify(i18n.t.templateApplied(tpl.name, before.size, store.items.length), i18n.t.undo, () => {
      for (const it of store.items) {
        const old = before.get(it.id)
        if (old) it.edits = old
      }
    })
  }
}

export const templates = new Templates()
