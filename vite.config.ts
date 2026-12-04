import { defineConfig, type Plugin, type ViteDevServer } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import { buildWebManifest } from './src/pwa/webManifest.ts'

const projectRoot = import.meta.dirname
const NOMINATIM_USER_AGENT = 'FrotaMaq/1.0 (https://frotamaq.app; suporte@frotamaq.app)'

/** Pages: /FrotaMaq/ | Vercel e local: /  (defina VITE_BASE_PATH no job de deploy). */
function resolveViteBase(): string {
  const fromEnv = process.env.VITE_BASE_PATH?.trim()
  if (fromEnv) {
    return fromEnv.endsWith('/') ? fromEnv : `${fromEnv}/`
  }
  if (process.env.VITE_DEPLOY_TARGET === 'github-pages') {
    return '/FrotaMaq/'
  }
  return '/'
}

function frotamaqPwa(base: string): Plugin {
  const source = `${JSON.stringify(buildWebManifest(base), null, 2)}\n`
  return {
    name: 'frotamaq-pwa-manifest',
    configureServer(server: ViteDevServer) {
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?')[0] ?? ''
        if (url.endsWith('/manifest.webmanifest') || url === '/manifest.webmanifest') {
          res.setHeader('Content-Type', 'application/manifest+json')
          res.end(source)
          return
        }
        next()
      })
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'manifest.webmanifest',
        source,
      })
    },
  }
}

const geoProxy = {
  '/geo/nominatim': {
    target: 'https://nominatim.openstreetmap.org',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/geo\/nominatim/, ''),
    headers: {
      'User-Agent': NOMINATIM_USER_AGENT,
      Accept: 'application/json',
    },
  },
  '/geo/osrm': {
    target: 'https://router.project-osrm.org',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/geo\/osrm/, ''),
  },
}

export default defineConfig({
  base: resolveViteBase(),
  plugins: [react(), tailwindcss(), frotamaqPwa(resolveViteBase())],
  envDir: '.',
  envPrefix: 'VITE_',
  server: {
    port: 5173,
    strictPort: true,
    proxy: geoProxy,
  },
  preview: {
    proxy: geoProxy,
  },
  resolve: {
    alias: {
      '@': path.resolve(projectRoot, './src'),
    },
  },
})
