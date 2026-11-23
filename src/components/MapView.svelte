<script lang="ts">
  import { setContext } from 'svelte'
  import type { Snippet } from 'svelte'
  import maplibregl from 'maplibre-gl'
  import 'maplibre-gl/dist/maplibre-gl.css'
  import { Protocol } from 'pmtiles'
  import {
    addSlotLayers,
    basemapParts,
    carryAppLayers,
    NONE_ID,
    basemapHost,
    noneStyle,
    resolveBasemapStyle,
    type BasemapParts,
  } from '../map/baseMapStyle'
  import { basemapState } from '../state/basemapState.svelte'
  import { reportError } from '../services/errorReporter'
  import type { BasemapOption } from '../types'

  const pmtilesProtocol = new Protocol()
  maplibregl.addProtocol('pmtiles', pmtilesProtocol.tile)

  let { children }: { children?: Snippet } = $props()

  let container: HTMLDivElement
  let mapInstance = $state<maplibregl.Map | null>(null)

  setContext('map', () => mapInstance)

  // What in the current style belongs to the basemap, so a switch knows what
  // to replace and what to carry over, and a tile error can be named.
  let current: BasemapParts = { layers: new Set(), sources: new Set() }
  let attribution: maplibregl.AttributionControl | null = null

  // The map starts on None, a style built locally, so 'load' fires at once and
  // the crash layers come up whether or not a basemap provider answers. The
  // chosen basemap is then applied like any later switch.
  $effect(() => {
    const map = new maplibregl.Map({
      container,
      style: noneStyle(),
      center: [-95.37, 29.76],
      zoom: 8,
      maxZoom: 18,
      attributionControl: false,
    })

    // MapLibre routes every style, source, and tile failure through this one
    // event, and with no listener writes only to the console. Non-fatal in
    // every case: a missing basemap or overlay leaves crash figures intact.
    map.on('error', (event) => {
      // MapLibre attaches the failing source's id for a source or tile
      // failure — but only the base event is in its published types, so the
      // field has to be read through a cast.
      const source = (event as { sourceId?: string }).sourceId
      const isBasemap = !source || current.sources.has(source)
      reportError(event.error ?? new Error('map error with no detail'), {
        where: isBasemap ? 'basemap' : `map layer "${source}"`,
        fatal: false,
        advice: isBasemap
          ? 'The background map could not be loaded. Try another one from the map menu.'
          : 'A map layer could not be loaded.',
      })
    })

    map.on('load', () => {
      current = basemapParts(map.getStyle())
      addSlotLayers(map)
      setCredit(map, '')
      basemapState.setShown('none')
      mapInstance = map
    })

    return () => {
      mapInstance = null
      attribution = null
      map.remove()
    }
  })

  // One control, replaced on each switch: MapLibre fixes a control's custom
  // text when it is created. Source credits inside a style are added by
  // MapLibre itself; this is only the extra line a provider asks for.
  function setCredit(map: maplibregl.Map, credit: string): void {
    if (attribution) map.removeControl(attribution)
    attribution = new maplibregl.AttributionControl({ compact: true, customAttribution: credit || undefined })
    map.addControl(attribution)
  }

  // Applies the user's choice. Keyed on the choice, per the rule that map
  // calls happen in an $effect keyed on state rather than in event handlers.
  let switching = 0
  // Sites whose basemap failed this session, so start-up fallback skips them.
  const failedHosts = new Set<string>()
  $effect(() => {
    const map = mapInstance
    const option = basemapState.selected()
    if (!map || option.id === basemapState.shown().id) return
    const attempt = ++switching
    applyBasemap(map, option, attempt)
  })

  async function applyBasemap(map: maplibregl.Map, option: BasemapOption, attempt: number): Promise<void> {
    let next: maplibregl.StyleSpecification
    try {
      next = await resolveBasemapStyle(option)
    } catch (error) {
      if (attempt !== switching) return
      // The map was never touched. On startup (nothing drawn yet) try the next
      // basemap from a site that has not failed before settling for no
      // background; otherwise put the menu back on what is drawn.
      failedHosts.add(basemapHost(option))
      const startingUp = basemapState.shown().id === NONE_ID
      const next = startingUp ? basemapState.fallback(failedHosts) : undefined
      basemapState.revertTo(next?.id ?? basemapState.shown().id)
      reportError(error as Error, {
        where: 'basemap',
        fatal: false,
        advice: `The "${option.label}" background map is not responding. The map is unchanged; try another one from the map menu.`,
      })
      return
    }
    // A later choice was made while this one loaded; let that one win.
    if (attempt !== switching || mapInstance !== map) return

    const old = current
    map.setStyle(next, {
      diff: false,
      transformStyle: (previous, incoming) => {
        current = basemapParts(incoming)
        return carryAppLayers(previous, incoming, old)
      },
    })
    setCredit(map, option.credit ?? '')
    basemapState.setShown(option.id)
  }
</script>

<div bind:this={container} class="map"></div>

{#if mapInstance}
  {@render children?.()}
{/if}

<style>
  .map {
    width: 100%;
    height: 100%;
    min-height: 0;
  }

  /* Keep the credit line clear of the crash legend in the bottom-left corner:
     a long one (Esri's) wraps on the right instead of running under it, where
     "Powered by Esri", which Esri requires to be visible, would be hidden. */
  .map :global(.maplibregl-ctrl-bottom-right) {
    left: 11rem;
  }
</style>
