import { describe, expect, it } from 'vitest'
import { canAddToHomeScreen, shouldShowInstallHint, type Device } from './installHint.ts'

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
const IPAD_SAFARI =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15'
const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'

const iPhone: Device = { userAgent: IPHONE_SAFARI, maxTouchPoints: 5, standalone: false }

describe('the Add to Home Screen card on Plan', () => {
  it('shows in an iPhone browser tab the first time', () => {
    expect(shouldShowInstallHint(iPhone, false)).toBe(true)
  })

  it('does not come back once it has been shown', () => {
    expect(shouldShowInstallHint(iPhone, true)).toBe(false)
  })
})

describe('the Home screen steps in Settings', () => {
  it('show in an iPhone browser tab, even after the Plan card was shown', () => {
    expect(canAddToHomeScreen(iPhone)).toBe(true)
  })

  it('show on an iPad, which calls itself a Mac but has a touch screen', () => {
    expect(canAddToHomeScreen({ userAgent: IPAD_SAFARI, maxTouchPoints: 5, standalone: false })).toBe(true)
  })

  it('are hidden once opened from the home screen', () => {
    expect(canAddToHomeScreen({ ...iPhone, standalone: true })).toBe(false)
  })

  it('are hidden on a real Mac and on Android', () => {
    expect(canAddToHomeScreen({ userAgent: IPAD_SAFARI, maxTouchPoints: 0, standalone: false })).toBe(false)
    expect(canAddToHomeScreen({ userAgent: ANDROID_CHROME, maxTouchPoints: 5, standalone: false })).toBe(false)
  })
})
