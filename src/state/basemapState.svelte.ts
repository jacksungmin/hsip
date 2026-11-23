// Which background map is showing. Chosen from the menu on the map; MapView
// applies it, and report maps are drawn on the same one.
//
// Remembered in the browser as a per-viewer convenience, not as part of the
// user's work, so it is not in sessionRegistry snapshots. Storage can be
// missing or throw (private windows, blocked site data), and the app then
// simply starts on the default.

import { BASEMAP_OPTIONS, NONE_ID, NONE_OPTION, basemapHost, basemapOption } from '../map/baseMapStyle'
import type { BasemapOption } from '../types'

const STORAGE_KEY = 'hsip.basemap'

export interface BasemapState {
  // The user's choice.
  selected(): BasemapOption
  select(id: string): void
  revertTo(id: string): void
  // What to try when a basemap fails on startup: the first menu entry not
  // served from a site that has already failed, or undefined if none is left.
  fallback(failedHosts: Set<string>): BasemapOption | undefined
  // The one actually drawn, which lags the choice while a style loads and
  // stays put if it fails. Report maps use this one.
  shown(): BasemapOption
  setShown(id: string): void
}

function remembered(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

function remember(id: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, id)
  } catch {
    // Not remembered next time; nothing else depends on it.
  }
}

class BasemapStateImpl implements BasemapState {
  // A remembered id the config no longer lists falls back to the default.
  #selected = $state<string>(BASEMAP_OPTIONS.find((o) => o.id === remembered())?.id ?? BASEMAP_OPTIONS[0].id)
  #shown = $state<string>(NONE_ID)

  selected(): BasemapOption {
    return basemapOption(this.#selected) ?? BASEMAP_OPTIONS[0]
  }

  // Menu choices only. Remembered once it has actually loaded (setShown), so
  // a provider that is blocked on this network is never what the next visit
  // starts on.
  select(id: string): void {
    if (!BASEMAP_OPTIONS.some((o) => o.id === id) || id === this.#selected) return
    this.#selected = id
  }

  // After a basemap fails to load: put the menu back on what is really drawn.
  revertTo(id: string): void {
    if (basemapOption(id)) this.#selected = id
  }

  fallback(failedHosts: Set<string>): BasemapOption | undefined {
    return BASEMAP_OPTIONS.find((o) => !failedHosts.has(basemapHost(o)))
  }

  shown(): BasemapOption {
    return basemapOption(this.#shown) ?? NONE_OPTION
  }

  setShown(id: string): void {
    this.#shown = id
    if (BASEMAP_OPTIONS.some((o) => o.id === id)) remember(id)
  }
}

export const basemapState: BasemapState = new BasemapStateImpl()
