import { describe, expect, it } from 'vitest'
import { buildWebManifest } from '@/pwa/webManifest'

describe('buildWebManifest', () => {
  it('gera manifesto PWA com identidade FrotaMaq e start_url de Pages', () => {
    const manifest = buildWebManifest('/FrotaMaq/')

    expect(manifest.name).toBe('FrotaMaq')
    expect(manifest.short_name).toBe('FrotaMaq')
    expect(manifest.display).toBe('standalone')
    expect(manifest.theme_color).toBe('#0f172a')
    expect(manifest.background_color).toBe('#0f172a')
    expect(manifest.start_url).toBe('/FrotaMaq/')
    expect(manifest.scope).toBe('/FrotaMaq/')
    expect(manifest.icons[0]?.src).toBe('/FrotaMaq/logo-frotamaq.svg')
    expect(manifest.icons[0]?.type).toBe('image/svg+xml')
  })

  it('normaliza a base sem barra final', () => {
    expect(buildWebManifest('/FrotaMaq').start_url).toBe('/FrotaMaq/')
  })
})
