// Which background map is showing. Chosen from the menu on the map; MapView
// applies it, and report maps are drawn on the same one.
//
// Remembered in the browser as a per-viewer convenience, not as part of the
// user's work, so it is not in sessionRegistry snapshots. Storage can be
// missing or throw (private windows, blocked site data), and the app then
// simply starts on the default.

import { BASEMAP_OPTIONS, basemapOption } from '../map/baseMapStyle'
import type { BasemapOption } from '../types'

const STORAGE_KEY = 'hsip.basemap'

export interface BasemapState {
  // The user's choice.
  selected(): BasemapOption
  select(id: string): void
  revertTo(id: string): void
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
  #selected = $state<string>(basemapOption(remembered() ?? '')?.id ?? BASEMAP_OPTIONS[0].id)
  #shown = $state<string>('none')

  selected(): BasemapOption {
    return basemapOption(this.#selected) ?? BASEMAP_OPTIONS[0]
  }

  select(id: string): void {
    if (!basemapOption(id) || id === this.#selected) return
    this.#selected = id
    remember(id)
  }

  // After a basemap fails to load: show the menu on what is really drawn, but
  // keep the remembered choice, so a provider that was blocked or down today
  // is tried again next visit.
  revertTo(id: string): void {
    if (basemapOption(id)) this.#selected = id
  }

  shown(): BasemapOption {
    return basemapOption(this.#shown) ?? BASEMAP_OPTIONS[BASEMAP_OPTIONS.length - 1]
  }

  setShown(id: string): void {
    this.#shown = id
  }
}

export const basemapState: BasemapState = new BasemapStateImpl()
