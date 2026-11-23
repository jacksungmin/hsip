// Shared basemap for the interactive map and transient report captures.
// Keeping this in one place prevents tile settings and attribution from
// drifting between the two.
//
// The basemaps are a list in config/app.yaml, and which kind each is is read
// off its URL rather than declared. MapLibre only ever accepts a style
// document — a list of sources and layers — so the two cases differ in who
// writes that document, not in what MapLibre is given:
//
//   vector: the URL *is* a style document, listing its own tile source and the
//           paint rules for it. We fetch it ourselves (resolveBasemapStyle).
//   raster: the URL is a bare tile address. We wrap it in a minimal document
//           with one source and one layer. There are no paint rules to write,
//           because raster tiles arrive already drawn.
//
// So a raster basemap needs a few more values (how deep the tiles go, how big
// they are, who to credit) only because a bare URL carries no metadata, while
// a vector style carries all of it inside. Those values have defaults that
// suit OpenStreetMap-derived sources, so in practice both cases are one URL.
//
// The app also has a basemap of its own, "None": a plain background with
// nothing to download. It is not in the menu. The map starts on it, so the
// app's own layers are up at once whether or not a provider answers, and it is
// what stays drawn if the chosen basemap cannot be loaded (see MapView).

import type { Map as MaplibreMap, StyleSpecification } from 'maplibre-gl'
import { basemaps } from '../data/appConfig'
import type { BasemapOption } from '../types'

export const NONE_ID = 'none'

export const NONE_OPTION: BasemapOption = {
  id: NONE_ID,
  label: 'No background map',
  url: '',
  attribution: '',
  maxZoom: 0,
  tileSize: 256,
}

// The menu: the configured basemaps, in config order.
export const BASEMAP_OPTIONS: BasemapOption[] = basemaps

export function basemapOption(id: string): BasemapOption | undefined {
  return id === NONE_ID ? NONE_OPTION : BASEMAP_OPTIONS.find((o) => o.id === id)
}

// The site a basemap is served from. Basemaps from one provider share it, and
// a network that blocks one blocks them all, so after one fails the others
// from that site are not worth the wait (a blocked request can take the full
// timeout to fail).
export function basemapHost(option: BasemapOption): string {
  try {
    return new URL(option.url).host
  } catch {
    return option.url
  }
}

// Kept in sync with the same check in vite-plugin-app-config.ts, which rejects
// a URL carrying only some of the three placeholders — the one malformed case
// this test would silently read as a vector style.
export function isRasterTemplate(url: string): boolean {
  return url.includes('{z}') && url.includes('{x}') && url.includes('{y}')
}

// The map area's own background colour (bg-muted), so None and the moment
// before a basemap arrives look the same.
const NONE_BACKGROUND = '#f4f4f5'

export function noneStyle(): StyleSpecification {
  return {
    version: 8,
    sources: {},
    layers: [{ id: 'basemap-none', type: 'background', paint: { 'background-color': NONE_BACKGROUND } }],
  }
}

// MapLibre's `style` option takes a URL or a style object: the URL for a
// vector style, a locally built document for a raster template or for None.
export function baseMapStyle(option: BasemapOption): string | StyleSpecification {
  if (option.id === NONE_ID) return noneStyle()
  if (!isRasterTemplate(option.url)) return option.url

  return {
    version: 8,
    sources: {
      basemap: {
        type: 'raster',
        tiles: [option.url],
        tileSize: option.tileSize,
        // Declaring this is what makes deep zoom work: MapLibre stretches the
        // deepest real tile to fill closer zooms. Without it, it requests
        // tiles the provider does not have and the map goes blank.
        maxzoom: option.maxZoom,
        attribution: option.attribution,
      },
    },
    layers: [{ id: 'basemap', type: 'raster', source: 'basemap' }],
  }
}

// MapLibre has no timeout of its own: a style URL that never answers would
// leave a switch pending for ever.
export const STYLE_TIMEOUT_MS = 15_000

const resolved = new Map<string, StyleSpecification>()

// The style as a finished document. A vector style is fetched here rather than
// handed to MapLibre as a URL, because MapLibre drops the current style the
// moment setStyle is called: if the new one then failed, the crash layers would
// go with it. Fetching first means a provider that is down or blocked leaves
// the map exactly as it was. Cached, so switching back costs nothing.
export async function resolveBasemapStyle(
  option: BasemapOption,
  fetcher: typeof fetch = fetch,
): Promise<StyleSpecification> {
  const cached = resolved.get(option.id)
  if (cached) return cached
  const style = baseMapStyle(option)
  if (typeof style !== 'string') return style

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), STYLE_TIMEOUT_MS)
  try {
    const response = await fetcher(style, { signal: controller.signal })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const doc = (await response.json()) as StyleSpecification & { error?: { message?: string } }
    // ArcGIS answers an invalid or expired key with HTTP 200 and an error body.
    if (doc.error || !Array.isArray(doc.layers)) {
      throw new Error(doc.error?.message ?? 'not a map style document')
    }
    resolved.set(option.id, doc)
    return doc
  } catch (error) {
    const reason = controller.signal.aborted ? `no answer within ${STYLE_TIMEOUT_MS}ms` : (error as Error).message
    throw new Error(`basemap "${option.label}" did not load (${reason}): ${redactKeys(style)}`, { cause: error })
  } finally {
    clearTimeout(timer)
  }
}

// Error text is copied into support emails; keep keys out of it.
export function redactKeys(url: string): string {
  return url.replace(/([?&](?:token|key|access_token|apikey)=)[^&]+/gi, '$1…')
}

// Which sources and layers in a style belong to the basemap.
export type BasemapParts = { layers: Set<string>; sources: Set<string> }

export function basemapParts(style: StyleSpecification): BasemapParts {
  return {
    layers: new Set(style.layers.map((l) => l.id)),
    sources: new Set(Object.keys(style.sources)),
  }
}

// The next basemap with the app's own sources and layers carried over from the
// current style, in their order, on top. Passed to MapLibre's setStyle as
// transformStyle, so a switch keeps crash points, overlays, sites and drawings
// without any of them being re-added.
export function carryAppLayers(
  previous: StyleSpecification | undefined,
  next: StyleSpecification,
  oldBasemap: BasemapParts,
): StyleSpecification {
  if (!previous) return next
  const appSources = Object.fromEntries(
    Object.entries(previous.sources).filter(([id]) => !oldBasemap.sources.has(id)),
  )
  const appLayers = previous.layers.filter((l) => !oldBasemap.layers.has(l.id))
  const nextLayerIds = new Set(next.layers.map((l) => l.id))
  const clash = appLayers.find((l) => nextLayerIds.has(l.id)) ?? Object.keys(appSources).find((id) => id in next.sources)
  if (clash) throw new Error(`basemap and app both use the id "${typeof clash === 'string' ? clash : clash.id}"`)
  return {
    ...next,
    sources: { ...next.sources, ...appSources },
    layers: [...next.layers, ...appLayers],
  }
}

const SLOT_LAYERS = [
  'slot-roads',
  'slot-region',
  'slot-site',
  'slot-heatmap',
  'slot-interaction',
] as const

// Empty layers at fixed positions, so app layers can be inserted at a known
// depth without naming any layer inside the basemap. That is what makes the
// basemap swappable: no app code refers to a basemap layer id, and none of
// these names appears in a normal style.
export function addSlotLayers(map: MaplibreMap): void {
  for (const id of SLOT_LAYERS) {
    map.addLayer({ id, type: 'background', paint: { 'background-opacity': 0 } })
  }
}
