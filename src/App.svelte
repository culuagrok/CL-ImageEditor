<script lang="ts">
  import { onMount } from 'svelte'
  import Editor from './components/Editor.svelte'
  import ExportSheet from './components/ExportSheet.svelte'
  import Icon from './components/Icon.svelte'
  import ImageList from './components/ImageList.svelte'
  import Preview from './components/Preview.svelte'
  import SettingsBar from './components/SettingsBar.svelte'
  import type { Item } from './lib/image'
  import { store } from './lib/store.svelte'

  let picker: HTMLInputElement
  let camera: HTMLInputElement
  let editing = $state<Item | null>(null)
  let exporting = $state(false)
  let dropping = $state(false)

  $effect(() => store.persist())

  onMount(async () => {
    await store.restore()
    if (new URLSearchParams(location.search).has('shared')) await takeShared()
  })

  /** Lấy ảnh mà service worker đã cất khi người dùng chia sẻ từ app khác. */
  async function takeShared() {
    history.replaceState(null, '', '/')
    if (!('caches' in window)) return
    const cache = await caches.open('shared-images')
    const files: File[] = []
    for (const req of await cache.keys()) {
      const res = await cache.match(req)
      if (res) {
        const blob = await res.blob()
        const type = res.headers.get('content-type') ?? blob.type
        files.push(new File([blob], decodeURIComponent(res.headers.get('x-name') ?? 'Ảnh'), { type }))
      }
      await cache.delete(req)
    }
    store.add(files)
  }

  function pick(e: Event & { currentTarget: HTMLInputElement }) {
    store.add([...(e.currentTarget.files ?? [])])
    e.currentTarget.value = ''
  }

  const busy = $derived(!!editing || exporting)

  function onpaste(e: ClipboardEvent) {
    const files = [...(e.clipboardData?.files ?? [])]
    if (busy || !files.length) return
    e.preventDefault()
    store.add(files)
  }

  function ondrop(e: DragEvent) {
    e.preventDefault()
    dropping = false
    if (!busy) store.add([...(e.dataTransfer?.files ?? [])])
  }

  function ondragover(e: DragEvent) {
    if (!e.dataTransfer?.types.includes('Files')) return
    e.preventDefault()
    dropping = !busy
  }
</script>

<svelte:window {onpaste} {ondrop} {ondragover} ondragleave={(e) => { if (!e.relatedTarget) dropping = false }} />

<input bind:this={picker} type="file" accept="image/*" multiple hidden onchange={pick} />
<input bind:this={camera} type="file" accept="image/*" capture="environment" hidden onchange={pick} />

<div class={['app', { has: store.items.length }]}>
  <header>
    <img src="/favicon.svg" alt="" width="30" height="30" />
    <h1>CL Image Editor</h1>
    {#if store.items.length}
      <button class="icon" onclick={() => store.sort()} aria-label="Sắp xếp theo tên" title="Sắp xếp theo tên"><Icon name="sort" /></button>
      <button class="icon" onclick={() => store.clear()} aria-label="Xoá hết ảnh" title="Xoá hết ảnh"><Icon name="trash" /></button>
    {/if}
  </header>

  {#if store.items.length}
    <div class="preview"><Preview /></div>
    <div class="side">
      <SettingsBar />
      <ImageList onedit={(it) => (editing = it)} />
      <div class="actions">
        <button class="secondary cam" onclick={() => camera.click()} aria-label="Chụp ảnh"><Icon name="camera" /></button>
        <button class="secondary" onclick={() => picker.click()}><Icon name="plus" size={20} />Thêm ảnh</button>
        <button class="primary" onclick={() => (exporting = true)} disabled={!!store.loading}><Icon name="download" size={20} />Xuất ảnh</button>
      </div>
    </div>
  {:else if store.ready}
    <main>
      <span class="art"><Icon name="images" size={72} /></span>
      <h2>Ghép và cắt ảnh</h2>
      <p>Ảnh được xử lý ngay trên máy của bạn, không gửi lên mạng.</p>
      <div class="start">
        <button class="primary big" onclick={() => picker.click()}><Icon name="plus" />Thêm ảnh</button>
        <button class="secondary big cam" onclick={() => camera.click()}><Icon name="camera" />Chụp ảnh</button>
      </div>
      <p class="tip">Có thể kéo thả ảnh vào đây hoặc dán bằng Ctrl+V.</p>
    </main>
  {/if}
</div>

{#if editing}
  <Editor item={editing} onclose={() => (editing = null)} />
{/if}
{#if exporting && store.items.length}
  <ExportSheet onclose={() => (exporting = false)} />
{/if}
{#if dropping}
  <div class="drop">Thả ảnh để thêm</div>
{/if}

<div class="toasts" role="status">
  {#if store.loading}
    <div class="toast">Đang đọc ảnh {store.loading.done}/{store.loading.total}…</div>
  {/if}
  {#if store.toast}
    {const t = $derived(store.toast)}
    <div class="toast">
      <span>{t.text}</span>
      {#if t.action}<button onclick={() => { const run = t.run; store.toast = null; run?.() }}>{t.action}</button>{/if}
    </div>
  {/if}
</div>

<style>
  .app { height: 100dvh; display: grid; grid-template-rows: auto minmax(0, 1fr); grid-template-columns: minmax(0, 1fr); }
  .app.has { grid-template-rows: auto minmax(180px, 36dvh) minmax(0, 1fr); }
  header { display: flex; align-items: center; gap: 10px; padding: calc(6px + env(safe-area-inset-top)) 8px 6px 14px; min-height: 56px; border-bottom: 1px solid var(--line); }
  h1 { font-size: 17px; margin: 0; flex: 1; font-weight: 650; }
  .preview { display: grid; min-height: 0; }
  .side { display: grid; grid-template-rows: auto minmax(0, 1fr) auto; min-height: 0; min-width: 0; border-top: 1px solid var(--line); }
  .actions { display: flex; gap: 10px; padding: 10px 14px calc(10px + env(safe-area-inset-bottom)); border-top: 1px solid var(--line); background: var(--panel); }
  .actions button { flex: 1; }
  .actions .cam { flex: none; width: 52px; padding: 0; }
  main { display: grid; align-content: center; justify-items: center; text-align: center; padding: 24px; gap: 10px; }
  main h2 { margin: 8px 0 0; font-size: 28px; letter-spacing: -0.01em; }
  main p { margin: 0; color: var(--muted); max-width: 34ch; line-height: 1.5; }
  .art { color: var(--accent-2); }
  .start { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; margin: 18px 0 10px; }
  .big { min-height: 56px; padding: 0 28px; font-size: 17px; }
  .drop { position: fixed; inset: 10px; border: 3px dashed var(--accent-2); border-radius: 18px; background: #232322e6; display: grid; place-items: center; font-size: 24px; pointer-events: none; z-index: 10; }
  .toasts { position: fixed; left: 12px; right: 12px; bottom: calc(84px + env(safe-area-inset-bottom)); display: grid; gap: 8px; justify-items: center; pointer-events: none; z-index: 20; }
  .toast { background: #f3f1ee; color: #222; border-radius: 10px; padding: 0 16px; min-height: 44px; display: flex; align-items: center; gap: 8px; max-width: 100%; box-shadow: 0 4px 20px #0008; pointer-events: auto; font-size: 15px; }
  .toast span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .toast button { color: #a92a1d; font-weight: 650; min-height: 44px; padding: 0 8px; margin-right: -8px; white-space: nowrap; }
  @media (pointer: fine) { .cam { display: none; } }
  @media (pointer: coarse) { .tip { display: none; } }
  @media (min-width: 900px) {
    .app.has { grid-template-rows: auto minmax(0, 1fr); grid-template-columns: 420px minmax(0, 1fr); }
    .app.has header { grid-column: 1 / -1; }
    .preview { order: 2; }
    .side { border-top: 0; border-right: 1px solid var(--line); }
  }
</style>
