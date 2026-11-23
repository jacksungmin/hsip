// Pins the basemap contract from config/app.yaml: each option is one URL, and
// the app works out whether it names a vector style document or a raster tile
// address. Also pins the two things a basemap switch depends on: a style that
// fails to arrive is caught before the map is touched, and the app's own
// layers are carried across intact.
//
// Worth a test rather than a browser check because only one branch can be
// live at a time per option, and the switch logic is what keeps crash points
// on the map.

import { describe, expect, it, vi } from 'vitest'
import type { StyleSpecification } from 'maplibre-gl'
import {
  BASEMAP_OPTIONS,
  NONE_ID,
  baseMapStyle,
  basemapOption,
  basemapParts,
  carryAppLayers,
  isRasterTemplate,
  redactKeys,
  resolveBasemapStyle,
} from './baseMapStyle'
import type { BasemapOption } from '../types'

const raster: BasemapOption = {
  id: 'osm',
  label: 'OpenStreetMap',
  url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution: '© OpenStreetMap contributors',
  maxZoom: 19,
  tileSize: 256,
}

const vector: BasemapOption = {
  id: 'light',
  label: 'Light',
  url: 'https://tiles.versatiles.org/assets/styles/neutrino/style.json',
  attribution: '© OpenStreetMap contributors · © VersaTiles',
  maxZoom: 19,
  tileSize: 256,
}

describe('isRasterTemplate', () => {
  it('recognises a tile template by its placeholders, not by extension', () => {
    expect(isRasterTemplate(raster.url)).toBe(true)
    expect(isRasterTemplate('https://example.org/tiles/{z}/{x}/{y}@2x.jpg')).toBe(true)
  })

  it('treats a style URL as vector even when it looks image-like', () => {
    expect(isRasterTemplate(vector.url)).toBe(false)
    expect(isRasterTemplate('https://example.org/style.json?format=png')).toBe(false)
  })
})

describe('baseMapStyle', () => {
  it('passes a vector style URL straight through', () => {
    expect(baseMapStyle(vector)).toBe(vector.url)
  })

  it('wraps a raster template in a one-source, one-layer style document', () => {
    const style = baseMapStyle(raster)
    if (typeof style === 'string') throw new Error('expected a style object')

    expect(style.version).toBe(8)
    expect(style.layers).toEqual([{ id: 'basemap', type: 'raster', source: 'basemap' }])
    expect(style.sources.basemap).toMatchObject({
      type: 'raster',
      tiles: [raster.url],
      tileSize: 256,
      attribution: raster.attribution,
    })
  })

  // Without a declared maxzoom MapLibre requests tiles past what the provider
  // has and the map goes blank on zoom-in, which is the failure a wrong value
  // here would cause and is invisible until someone zooms.
  it('declares the provider tile depth so closer zooms overzoom instead of blanking', () => {
    const style = baseMapStyle({ ...raster, maxZoom: 17 })
    if (typeof style === 'string') throw new Error('expected a style object')
    expect(style.sources.basemap).toMatchObject({ maxzoom: 17 })
  })

  it('builds None locally, with nothing to download', () => {
    const style = baseMapStyle(basemapOption(NONE_ID)!)
    if (typeof style === 'string') throw new Error('expected a style object')
    expect(style.sources).toEqual({})
    expect(style.layers.map((l) => l.type)).toEqual(['background'])
  })
})

describe('BASEMAP_OPTIONS', () => {
  it('lists the configured basemaps, without the internal None', () => {
    expect(BASEMAP_OPTIONS.length).toBeGreaterThan(1)
    expect(BASEMAP_OPTIONS.map((o) => o.id)).not.toContain(NONE_ID)
    expect(new Set(BASEMAP_OPTIONS.map((o) => o.id)).size).toBe(BASEMAP_OPTIONS.length)
    expect(basemapOption(NONE_ID)?.id).toBe(NONE_ID)
  })

  it('has every {key} placeholder filled in by the build', () => {
    for (const o of BASEMAP_OPTIONS) {
      expect(o.url.replace(/\{[zxy]\}/g, '')).not.toMatch(/\{\w+\}/)
    }
  })
})

describe('resolveBasemapStyle', () => {
  const json = (body: unknown, status = 200) =>
    vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch

  it('fetches a vector style so a failure is caught before the map changes', async () => {
    const doc = { version: 8, sources: {}, layers: [] }
    await expect(resolveBasemapStyle({ ...vector, id: 'v1' }, json(doc))).resolves.toEqual(doc)
  })

  // ArcGIS answers a bad or expired key with HTTP 200 and an error body.
  it('rejects an error body that came back with HTTP 200', async () => {
    const option = { ...vector, id: 'v2', url: 'https://example.org/style?token=SECRET' }
    const error = await resolveBasemapStyle(option, json({ error: { code: 498, message: 'Token Invalid.' } })).catch(
      (e: Error) => e,
    )
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toContain('Token Invalid.')
    expect((error as Error).message).not.toContain('SECRET')
  })

  it('rejects an HTTP error', async () => {
    await expect(resolveBasemapStyle({ ...vector, id: 'v3' }, json({}, 403))).rejects.toThrow('HTTP 403')
  })
})

describe('redactKeys', () => {
  it('hides key values in URLs that go into error reports', () => {
    expect(redactKeys('https://x.org/s?token=abc&f=json')).toBe('https://x.org/s?token=…&f=json')
    expect(redactKeys('https://x.org/s?access_token=abc')).toBe('https://x.org/s?access_token=…')
  })
})

describe('carryAppLayers', () => {
  const oldBase: StyleSpecification = {
    version: 8,
    sources: { esri: { type: 'vector', url: 'https://old' } },
    layers: [{ id: 'water', type: 'fill', source: 'esri', 'source-layer': 'water' }],
  }
  const appSources = {
    'crash-points': { type: 'vector', url: 'pmtiles://crashes' },
    'site-buffers': { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
  } as StyleSpecification['sources']
  const appLayers = [
    { id: 'slot-roads', type: 'background', paint: { 'background-opacity': 0 } },
    { id: 'crash-points', type: 'circle', source: 'crash-points', 'source-layer': 'crashes' },
    { id: 'slot-site', type: 'background', paint: { 'background-opacity': 0 } },
    { id: 'site-buffers', type: 'fill', source: 'site-buffers' },
  ] as StyleSpecification['layers']
  const previous: StyleSpecification = {
    ...oldBase,
    sources: { ...oldBase.sources, ...appSources },
    layers: [...oldBase.layers, ...appLayers],
  }
  const next: StyleSpecification = {
    version: 8,
    sources: { basemap: { type: 'raster', tiles: ['https://t/{z}/{x}/{y}'] } },
    layers: [{ id: 'basemap', type: 'raster', source: 'basemap' }],
  }

  it('swaps the basemap and keeps the app layers, in order, on top', () => {
    const merged = carryAppLayers(previous, next, basemapParts(oldBase))
    expect(merged.layers.map((l) => l.id)).toEqual(['basemap', 'slot-roads', 'crash-points', 'slot-site', 'site-buffers'])
    expect(Object.keys(merged.sources).sort()).toEqual(['basemap', 'crash-points', 'site-buffers'])
    expect(merged.sources['site-buffers']).toBe(appSources['site-buffers'])
  })

  it('refuses a basemap whose ids clash with the app instead of silently dropping a layer', () => {
    const clashing = { ...next, layers: [...next.layers, { id: 'crash-points', type: 'background' }] } as StyleSpecification
    expect(() => carryAppLayers(previous, clashing, basemapParts(oldBase))).toThrow('crash-points')
  })
})
