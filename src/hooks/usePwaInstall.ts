import { useCallback, useEffect, useState } from 'react'
import {
  getDeferredInstallPrompt,
  isIosDevice,
  isStandaloneDisplay,
  promptNativeInstall,
  subscribePwaInstall,
} from '@/pwa/pwaInstall'

export function usePwaInstall() {
  const [standalone, setStandalone] = useState(() =>
    typeof window === 'undefined' ? false : isStandaloneDisplay(),
  )
  const [ios, setIos] = useState(() =>
    typeof window === 'undefined' ? false : isIosDevice(),
  )
  const [canPrompt, setCanPrompt] = useState(() => Boolean(getDeferredInstallPrompt()))

  useEffect(() => {
    setStandalone(isStandaloneDisplay())
    setIos(isIosDevice())
    setCanPrompt(Boolean(getDeferredInstallPrompt()))
    return subscribePwaInstall(() => {
      setStandalone(isStandaloneDisplay())
      setCanPrompt(Boolean(getDeferredInstallPrompt()))
    })
  }, [])

  const promptInstall = useCallback(async () => promptNativeInstall(), [])

  return {
    visible: !standalone,
    ios,
    canPrompt,
    promptInstall,
  }
}
