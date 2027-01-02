<script lang="ts">
  import { onMount } from 'svelte'
  import Editor from './components/Editor.svelte'
  import ExportSheet from './components/ExportSheet.svelte'
  import Icon from './components/Icon.svelte'
  import ImageList from './components/ImageList.svelte'
  import Preview from './components/Preview.svelte'
  import SettingsBar from './components/SettingsBar.svelte'
  import { canShareImages, quickFiles, shareBatches, shareFiles } from './lib/export'
  import { i18n, languages } from './lib/i18n.svelte'
  import TemplateBar from './components/TemplateBar.svelte'
  import type { Item } from './lib/image'
  import { store } from './lib/store.svelte'

  const t = $derived(i18n.t)

  let picker: HTMLInputElement
  let camera: HTMLInputElement
  let editing = $state<Item | null>(null)
  let start = $state<'crop' | 'row' | 'col'>('crop')
  let exporting = $state(false)
  let dropping = $state(false)

  $effect(() => store.persist())
  $effect(() => i18n.apply())

  onMount(async () => {
    await store.restore()
    if (new URLSearchParams(location.search).has('shared')) await takeShared()
  })

  /** Picks up images the service worker parked when the user shared them from another app. */
  async function takeShared() {
    history.replaceState(null, '', import.meta.env.BASE_URL)
    if (!('caches' in window)) return
    const cache = await caches.open('shared-images')
    const files: File[] = []
    for (const req of await cache.keys()) {
      const res = await cache.match(req)
      if (res) {
        const blob = await res.blob()
        const type = res.headers.get('content-type') ?? blob.type
        files.push(new File([blob], decodeURIComponent(res.headers.get('x-name') ?? i18n.t.imageName), { type }))
      }
      await cache.delete(req)
    }
    store.add(files)
  }

  function edit(it: Item, how: typeof start = 'crop') {
    start = how
    editing = it
  }

  function pick(e: Event & { currentTarget: HTMLInputElement }) {
    store.add([...(e.currentTarget.files ?? [])])
    e.currentTarget.value = ''
  }

  const shareable = canShareImages()
  let sharing = $state(false)

  async function sendOut(files: File[]) {
    const [now, ...later] = shareBatches(files)
    const r = await shareFiles(now, store.settings)
    const rest = later.flat()
    if (r === 'expired') store.notify(t.shareReady, t.share, () => void sendOut(files))
    else if (r === 'failed') store.notify(t.shareFailed)
    // Every batch needs its own tap; leave time to come back from the other app.
    else if (r === 'ok' && rest.length) store.notify(t.shareRest(rest.length), t.share, () => void sendOut(rest), 120_000)
  }

  async function quickShare() {
    sharing = true
    try {
      const items = store.items.map((it) => ({ ...it, edits: $state.snapshot(it.edits) }))
      const { files, plans } = await quickFiles(items, $state.snapshot(store.settings))
      sharing = false
      const shrunk = plans.find((p) => p.exceeds)
      if (shrunk) store.notify(t.shrunk(shrunk.layout.w, shrunk.layout.h))
      await sendOut(files)
    } catch (e) {
      console.error(e)
      store.notify(t.createFailed)
    } finally {
      sharing = false
    }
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
    <img src="{import.meta.env.BASE_URL}favicon.png" alt="" width="30" height="30" />
    <h1>CL Image Editor</h1>
    <label class="lang" title={t.language}>
      <span class="sr">{t.language}</span>
      <select bind:value={i18n.lang}>
        {#each languages as l (l.code)}<option value={l.code} lang={l.code}>{l.name}</option>{/each}
      </select>
    </label>
    {#if store.items.length}
      <button class="icon" onclick={() => store.sort()} aria-label={t.sortByName} title={t.sortByName}><Icon name="sort" /></button>
      <button class="icon" onclick={() => store.clear()} aria-label={t.clearAll} title={t.clearAll}><Icon name="trash" /></button>
    {/if}
  </header>

  {#if store.items.length}
    <div class="preview"><Preview /></div>
    <div class="side">
      <div>
        <SettingsBar onquick={(how) => edit(store.items[0], how)} />
        <TemplateBar />
      </div>
      <ImageList onedit={(it) => edit(it)} />
      <div class="actions">
        <button class="secondary cam" onclick={() => camera.click()} aria-label={t.takePhoto}><Icon name="camera" /></button>
        <button class="secondary add" onclick={() => picker.click()} aria-label={t.addImages}><Icon name="plus" size={20} /><span>{t.addImages}</span></button>
        <button class="primary" onclick={() => (exporting = true)} disabled={!!store.loading}><Icon name="download" size={20} />{t.export}</button>
        {#if shareable}
          <button class="primary" onclick={quickShare} disabled={!!store.loading || sharing}><Icon name="share" size={20} />{t.share}</button>
        {/if}
      </div>
    </div>
  {:else if store.ready}
    <main>
      <span class="art"><Icon name="images" size={72} /></span>
      <h2>{t.title}</h2>
      <p>{t.tagline}</p>
      <div class="start">
        <button class="primary big" onclick={() => picker.click()}><Icon name="plus" />{t.addImages}</button>
        <button class="secondary big cam" onclick={() => camera.click()}><Icon name="camera" />{t.takePhoto}</button>
      </div>
      <p class="tip">{t.dropTip}</p>
    </main>
  {/if}
</div>

{#if editing}
  <Editor item={editing} {start} onclose={() => (editing = null)} />
{/if}
{#if exporting && store.items.length}
  <ExportSheet onclose={() => (exporting = false)} />
{/if}
{#if dropping}
  <div class="drop">{t.dropHere}</div>
{/if}

<div class="toasts" role="status">
  {#if store.loading}
    <div class="toast">{t.reading(store.loading.done, store.loading.total)}</div>
  {/if}
  {#if sharing}<div class="toast">{t.creating}</div>{/if}
  {#if store.toast}
    {const toast = $derived(store.toast)}
    <div class="toast">
      <span>{toast.text}</span>
      {#if toast.action}<button onclick={() => { const run = toast.run; store.toast = null; run?.() }}>{toast.action}</button>{/if}
    </div>
  {/if}
</div>

<style>
  .app { height: 100dvh; display: grid; grid-template-rows: auto minmax(0, 1fr); grid-template-columns: minmax(0, 1fr); }
  .app.has { grid-template-rows: auto minmax(180px, 36dvh) minmax(0, 1fr); }
  header { display: flex; align-items: center; gap: 10px; padding: calc(6px + env(safe-area-inset-top)) 8px 6px 14px; min-height: 56px; border-bottom: 1px solid var(--line); }
  h1 { font-size: 17px; margin: 0; flex: 1; font-weight: 650; }
  .lang select { min-height: 36px; padding: 0 4px; font-size: 14px; background: none; }
  .lang option { background: var(--panel); }
  .preview { display: grid; min-height: 0; }
  .side > div { min-width: 0; }
  .side { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr) auto; min-height: 0; min-width: 0; border-top: 1px solid var(--line); }
  .actions { display: flex; gap: 8px; padding: 10px 14px calc(10px + env(safe-area-inset-bottom)); border-top: 1px solid var(--line); background: var(--panel); }
  .actions button { flex: 1 1 auto; padding: 0 10px; }
  .actions .cam { flex: none; width: 52px; padding: 0; }
  main { display: grid; align-content: center; justify-items: center; text-align: center; padding: 24px; gap: 10px; }
  main h2 { margin: 8px 0 0; font-size: 28px; letter-spacing: -0.01em; }
  main p { margin: 0; color: var(--muted); max-width: 34ch; line-height: 1.5; }
  .art { color: var(--accent-2); }
  .start { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; margin: 18px 0 10px; }
  .big { min-height: 56px; min-width: 160px; padding: 0 20px; font-size: 17px; }
  .drop { position: fixed; inset: 10px; border: 3px dashed var(--accent-2); border-radius: 18px; background: #232322e6; display: grid; place-items: center; font-size: 24px; pointer-events: none; z-index: 10; }
  .toasts { position: fixed; left: 12px; right: 12px; bottom: calc(84px + env(safe-area-inset-bottom)); display: grid; gap: 8px; justify-items: center; pointer-events: none; z-index: 20; }
  .toast { background: #f3f1ee; color: #222; border-radius: 10px; padding: 0 16px; min-height: 44px; display: flex; align-items: center; gap: 8px; max-width: 100%; box-shadow: 0 4px 20px #0008; pointer-events: auto; font-size: 15px; }
  .toast span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .toast button { color: #a92a1d; font-weight: 650; min-height: 44px; padding: 0 8px; margin-right: -8px; white-space: nowrap; }
  /* Phones with images loaded: keep only the logo so the buttons fit. */
  @media (max-width: 480px) {
    .has h1 { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    .has .lang { margin-left: auto; }
  }
  @media (max-width: 899px) {
    .actions .add { flex: none; width: 52px; padding: 0; }
    .add span { display: none; }
  }
  @media (pointer: fine) { .cam { display: none; } }
  @media (pointer: coarse) { .tip { display: none; } }
  @media (min-width: 900px) {
    .app.has { grid-template-rows: auto minmax(0, 1fr); grid-template-columns: 420px minmax(0, 1fr); }
    .app.has header { grid-column: 1 / -1; }
    .preview { order: 2; }
    .side { border-top: 0; border-right: 1px solid var(--line); }
  }
</style>
