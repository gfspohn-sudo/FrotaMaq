import { describe, expect, it } from 'vitest'
import { isIosDevice, isStandaloneDisplay } from '@/pwa/pwaInstall'

describe('pwaInstall', () => {
  it('não marca desktop jsdom como standalone nem iOS', () => {
    expect(isStandaloneDisplay()).toBe(false)
    expect(isIosDevice()).toBe(false)
  })
})
