export interface FrotaMaqWebManifest {
  name: string
  short_name: string
  description: string
  start_url: string
  scope: string
  id: string
  display: 'standalone'
  background_color: string
  theme_color: string
  lang: string
  dir: 'ltr'
  orientation: 'portrait-primary'
  categories: string[]
  icons: Array<{
    src: string
    sizes: string
    type: string
    purpose: string
  }>
}

/** Gera o Web App Manifest. No GitHub Pages a base é `/FrotaMaq/`. */
export function buildWebManifest(base = '/FrotaMaq/'): FrotaMaqWebManifest {
  const normalized = base.endsWith('/') ? base : `${base}/`
  const icon = `${normalized}logo-frotamaq.svg`

  return {
    name: 'FrotaMaq',
    short_name: 'FrotaMaq',
    description: 'Gestão inteligente de frotas, sustentabilidade ESG e apoio à decisão com IA.',
    start_url: normalized,
    scope: normalized,
    id: normalized,
    display: 'standalone',
    background_color: '#0f172a',
    theme_color: '#0f172a',
    lang: 'pt-BR',
    dir: 'ltr',
    orientation: 'portrait-primary',
    categories: ['business', 'productivity'],
    icons: [
      { src: icon, sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
      { src: icon, sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
    ],
  }
}
