export type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type PwaListener = () => void

let deferredPrompt: BeforeInstallPromptEvent | null = null
const listeners = new Set<PwaListener>()

function notify() {
  for (const listener of listeners) listener()
}

export function initPwaInstallCapture(): void {
  if (typeof window === 'undefined') return

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    deferredPrompt = event as BeforeInstallPromptEvent
    notify()
  })

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    notify()
  })
}

export function subscribePwaInstall(listener: PwaListener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getDeferredInstallPrompt(): BeforeInstallPromptEvent | null {
  return deferredPrompt
}

export function isStandaloneDisplay(): boolean {
  if (typeof window === 'undefined') return false
  const media = window.matchMedia?.('(display-mode: standalone)')
  const iosStandalone = 'standalone' in window.navigator
    && Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
  return Boolean(media?.matches) || iosStandalone
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  const iPhone = /iphone|ipad|ipod/i.test(ua)
  const iPadOs = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
  return iPhone || iPadOs
}

export async function promptNativeInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferredPrompt) return 'unavailable'
  const current = deferredPrompt
  deferredPrompt = null
  await current.prompt()
  const { outcome } = await current.userChoice
  notify()
  return outcome
}
