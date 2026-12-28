// Keeps work in progress so it survives closing the tab.
import type { Edits } from './geometry'

export interface SavedItem { id: string; name: string; edits: Edits }

let opening: Promise<IDBDatabase> | undefined

function open() {
  return (opening ??= new Promise((ok, fail) => {
    const req = indexedDB.open('cl-image-editor', 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore('blobs')
      req.result.createObjectStore('state')
    }
    req.onsuccess = () => ok(req.result)
    req.onerror = () => fail(req.error)
  }))
}

const wait = <T>(req: IDBRequest<T>) =>
  new Promise<T>((ok, fail) => {
    req.onsuccess = () => ok(req.result)
    req.onerror = () => fail(req.error)
  })

export async function save(items: SavedItem[], blobs: Map<string, Blob>) {
  const db = await open()
  const have = new Set((await wait(db.transaction('blobs').objectStore('blobs').getAllKeys())) as string[])
  const tx = db.transaction(['blobs', 'state'], 'readwrite')
  const done = new Promise<void>((ok, fail) => {
    tx.oncomplete = () => ok()
    tx.onerror = tx.onabort = () => fail(tx.error)
  })
  const store = tx.objectStore('blobs')
  for (const [id, blob] of blobs) if (!have.has(id)) store.put(blob, id)
  for (const id of have) if (!blobs.has(id)) store.delete(id)
  tx.objectStore('state').put(items, 'items')
  await done
}

export async function load(): Promise<(SavedItem & { blob: Blob })[]> {
  const db = await open()
  const tx = db.transaction(['blobs', 'state'])
  const items = ((await wait(tx.objectStore('state').get('items'))) ?? []) as SavedItem[]
  const blobs = await Promise.all(items.map((it) => wait<Blob | undefined>(tx.objectStore('blobs').get(it.id))))
  return items.flatMap((it, i) => (blobs[i] ? [{ ...it, blob: blobs[i] }] : []))
}
