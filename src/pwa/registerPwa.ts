import { initPwaInstallCapture } from './pwaInstall'

/** Registra o Service Worker só em produção — o app continua 100% usável no desktop via navegador. */
export function registerPwa(): void {
  initPwaInstallCapture()
  if (!import.meta.env.PROD) return
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return

  const swUrl = `${import.meta.env.BASE_URL}sw.js`
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(swUrl).catch(() => {
      /* Sem SW o site segue funcionando normalmente. */
    })
  })
}
