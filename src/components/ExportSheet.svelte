<script lang="ts">
  import { onMount } from 'svelte'
  import { planExport } from '../lib/geometry'
  import { canEncodeWebp, getLimits, itemSize, renderExport, TRANSPARENT, type Format } from '../lib/image'
  import { store } from '../lib/store.svelte'
  import Icon from './Icon.svelte'

  let { onclose }: { onclose: () => void } = $props()

  const webp = canEncodeWebp()
  const formats: { v: Format; label: string }[] = [
    { v: 'png', label: 'PNG' }, { v: 'jpeg', label: 'JPG' }, ...(webp ? [{ v: 'webp' as const, label: 'WebP' }] : []),
  ]
  const saved = localStorage.getItem('cl-image-format') as Format | null

  let dialog: HTMLDialogElement
  let format = $state<Format>(formats.some((f) => f.v === saved) ? saved! : 'jpeg')
  let quality = $state(92)
  let scale = $state(1)
  let mode = $state<'shrink' | 'split'>('shrink')
  let files = $state.raw<File[] | null>(null)
  let error = $state('')

  const sizes = $derived(store.items.map(itemSize))
  const limits = $derived(getLimits(format))
  const plan = $derived(planExport(sizes, store.settings, scale, limits, mode))
  const splitCount = $derived(planExport(sizes, store.settings, scale, limits, 'split').parts.length)
  const bytes = $derived(files?.reduce((n, f) => n + f.size, 0) ?? 0)
  const canShare = $derived(!!files && !!navigator.canShare?.({ files }))

  onMount(() => dialog.showModal())

  const stamp = () => {
    const d = new Date()
    const p = (n: number) => String(n).padStart(2, '0')
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds())
  }

  // Tạo sẵn file mỗi khi đổi tuỳ chọn: biết dung lượng thật, và khi bấm Chia sẻ
  // thì file đã có ngay (iOS từ chối chia sẻ nếu phải chờ lâu sau cú chạm).
  $effect(() => {
    const [p, f, q] = [plan, format, quality / 100]
    const settings = $state.snapshot(store.settings)
    const items = store.items.map((it) => ({ ...it, edits: $state.snapshot(it.edits) }))
    localStorage.setItem('cl-image-format', f)
    let stop = false
    files = null
    error = ''
    const timer = setTimeout(async () => {
      try {
        const blobs = await renderExport(items, settings, p, f, q, () => stop)
        if (stop) return
        const name = 'cl-image-' + stamp()
        const ext = f === 'jpeg' ? 'jpg' : f
        files = blobs.map((b, i) => new File([b], name + (blobs.length > 1 ? '-' + (i + 1) : '') + '.' + ext, { type: b.type }))
      } catch (e) {
        console.error(e)
        if (!stop) error = 'Không tạo được ảnh. Thử giảm kích thước xuống.'
      }
    }, 250)
    return () => {
      stop = true
      clearTimeout(timer)
    }
  })

  const human = (n: number) =>
    n > 1e6 ? (n / 1e6).toLocaleString('vi', { maximumFractionDigits: 1 }) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB'

  async function download() {
    for (const f of files ?? []) {
      const url = URL.createObjectURL(f)
      const a = document.createElement('a')
      a.href = url
      a.download = f.name
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
      await new Promise((ok) => setTimeout(ok, 300)) // trình duyệt bỏ bớt file nếu tải dồn dập
    }
  }

  async function share() {
    if (!files) return
    try {
      await navigator.share({ files })
    } catch (e) {
      if ((e as Error).name !== 'AbortError') error = 'Không chia sẻ được. Bạn thử Tải về nhé.'
    }
  }
</script>

<dialog bind:this={dialog} aria-labelledby="ex-title" oncancel={(e) => { e.preventDefault(); onclose() }}
  onpointerdown={(e) => { if (e.target === dialog) onclose() }}>
  <div class="sheet">
    <header>
      <h2 id="ex-title">Xuất ảnh</h2>
      <button class="icon" onclick={onclose} aria-label="Đóng"><Icon name="x" /></button>
    </header>

    <div class="field">
      <span>Định dạng</span>
      <div class="seg" role="group" aria-label="Định dạng">
        {#each formats as f (f.v)}
          <button class={{ on: format === f.v }} aria-pressed={format === f.v} onclick={() => (format = f.v)}>{f.label}</button>
        {/each}
      </div>
    </div>
    {#if format !== 'png'}
      <label class="field">
        <span>Chất lượng</span>
        <span class="range"><input type="range" min="40" max="100" bind:value={quality} /><output>{quality}%</output></span>
      </label>
    {/if}
    <label class="field">
      <span>Kích thước</span>
      <select bind:value={scale}>
        <option value={1}>100%</option><option value={0.75}>75%</option><option value={0.5}>50%</option><option value={0.25}>25%</option>
      </select>
    </label>

    {#if format === 'jpeg' && store.settings.bg === TRANSPARENT}
      <p class="note">JPG không có nền trong suốt, phần trống sẽ thành màu trắng.</p>
    {/if}
    {#if plan.exceeds}
      <fieldset>
        <legend>Ảnh quá lớn để xuất nguyên cỡ {format === 'webp' ? 'ở định dạng WebP' : 'trên máy này'}</legend>
        <label><input type="radio" bind:group={mode} value="shrink" />Thu nhỏ cho vừa một file</label>
        <label><input type="radio" bind:group={mode} value="split" />Giữ nét, tách thành {splitCount} file</label>
      </fieldset>
    {/if}

    <p class="sum" aria-live="polite">
      {#if error}<span class="err">{error}</span>
      {:else if files}
        {plan.layout.w} × {plan.layout.h}{files.length > 1 ? ', ' + files.length + ' file' : ''} · {human(bytes)}
      {:else}Đang tạo ảnh…{/if}
    </p>

    <div class="actions">
      {#if canShare}
        <button class="secondary" onclick={share}><Icon name="share" size={20} />Chia sẻ</button>
      {/if}
      <button class="primary" onclick={download} disabled={!files}><Icon name="download" size={20} />Tải về</button>
    </div>
  </div>
</dialog>

<style>
  dialog { border: 0; padding: 0; background: var(--panel); color: var(--text); width: 100%; max-width: 440px; border-radius: 18px; }
  dialog::backdrop { background: #000a; }
  .sheet { padding: 8px 18px calc(18px + env(safe-area-inset-bottom)); display: grid; gap: 14px; }
  header { display: flex; justify-content: space-between; align-items: center; margin-right: -10px; }
  h2 { margin: 0; font-size: 19px; }
  .field { display: grid; grid-template-columns: 96px 1fr; align-items: center; gap: 10px; }
  .range { display: flex; gap: 8px; align-items: center; }
  .range input { flex: 1; min-width: 0; }
  output { width: 44px; text-align: right; font-variant-numeric: tabular-nums; }
  fieldset { border: 1px solid var(--accent-2); border-radius: 10px; margin: 0; padding: 6px 12px 8px; }
  legend { font-size: 14px; padding: 0 6px; margin-left: -6px; }
  fieldset label { display: flex; gap: 10px; align-items: center; min-height: 40px; }
  .note { margin: 0; font-size: 14px; color: var(--muted); }
  .sum { margin: 0; min-height: 1.5em; font-variant-numeric: tabular-nums; }
  .err { color: var(--accent-text); }
  .actions { display: flex; gap: 10px; }
  .actions button { flex: 1; }
  @media (max-width: 600px) { dialog { margin: auto 0 0; max-width: none; border-radius: 18px 18px 0 0; } }
</style>
