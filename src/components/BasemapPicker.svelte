<!-- Background map menu, under the overlay list at the top right of the map. Choices come from
     config/app.yaml plus None; the choice is state (basemapState), and MapView
     applies it. -->
<script lang="ts">
  import * as Popover from '$lib/components/ui/popover'
  import Layers from '@lucide/svelte/icons/layers'
  import Check from '@lucide/svelte/icons/check'
  import { BASEMAP_OPTIONS } from '../map/baseMapStyle'
  import { basemapState } from '../state/basemapState.svelte'

  let open = $state(false)
  const selected = $derived(basemapState.selected())
  const loading = $derived(selected.id !== basemapState.shown().id)

  function choose(id: string) {
    basemapState.select(id)
    open = false
  }
</script>

<Popover.Root bind:open>
  <Popover.Trigger>
    {#snippet child({ props })}
      <button
        {...props}
        class="flex h-8 items-center gap-1.5 rounded-md border bg-background px-2.5 text-[13px] font-medium text-foreground shadow-sm hover:bg-muted"
        aria-label="Background map: {selected.label}"
      >
        <Layers size={14} class="text-muted-foreground" />
        <span>{selected.label}</span>
        {#if loading}
          <span class="text-xs font-normal text-muted-foreground">loading…</span>
        {/if}
      </button>
    {/snippet}
  </Popover.Trigger>
  <Popover.Content side="bottom" align="end" class="w-52 p-1">
    <div class="px-2 pb-1 pt-1.5 text-xs font-medium text-muted-foreground">Background map</div>
    <ul role="listbox" aria-label="Background map">
      {#each BASEMAP_OPTIONS as option (option.id)}
        <li role="option" aria-selected={option.id === selected.id}>
          <button
            class="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-sm hover:bg-muted"
            onclick={() => choose(option.id)}
          >
            <span>{option.label}</span>
            {#if option.id === selected.id}
              <Check size={14} class="text-primary" />
            {/if}
          </button>
        </li>
      {/each}
    </ul>
  </Popover.Content>
</Popover.Root>
