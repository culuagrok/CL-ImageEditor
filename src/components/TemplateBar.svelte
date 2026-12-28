<script lang="ts">
  import { i18n } from '../lib/i18n.svelte'
  import { templates } from '../lib/templates.svelte'
  import Icon from './Icon.svelte'

  const t = $derived(i18n.t)
  let managing = $state(false)
</script>

{#if templates.list.length}
  <div class="row" role="group" aria-label={t.templates}>
    <div class="chips">
      {#each templates.list as tpl (tpl.id)}
        {#if managing}
          <button class="chip del" onclick={() => templates.remove(tpl)} aria-label={t.removeItem(tpl.name)}>{tpl.name}<Icon name="x" size={16} /></button>
        {:else}
          <button class="chip" onclick={() => templates.applyAll(tpl)}><Icon name="template" size={16} />{tpl.name}</button>
        {/if}
      {/each}
    </div>
    <button class={['icon', { on: managing }]} aria-pressed={managing} onclick={() => (managing = !managing)}
      aria-label={t.manageTemplates} title={t.manageTemplates}><Icon name={managing ? 'check' : 'pencil'} size={18} /></button>
  </div>
{/if}

<style>
  .row { display: flex; align-items: center; padding: 6px 6px 6px 14px; border-bottom: 1px solid var(--line); background: var(--panel); }
  .chips { flex: 1; min-width: 0; display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; }
  .del { border-color: var(--accent-text); color: var(--accent-text); }
  .on { color: var(--accent-text); }
</style>
