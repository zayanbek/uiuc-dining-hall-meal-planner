// Where to explain adding the app to the home screen. iPhones and iPads have no install button, so the app
// explains the Share menu: once on Plan, then always in Settings. Android's Chrome offers its own install prompt.

export interface Device {
  userAgent: string
  /** iPads describe themselves as a Mac; a touch screen is how to tell them apart. */
  maxTouchPoints: number
  /** Already opened from the home screen. */
  standalone: boolean
}

export function isAppleTouchDevice({ userAgent, maxTouchPoints }: Device): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)
}

/** An iPhone or iPad browser tab, where the Share menu can add the app; Settings explains how. */
export function canAddToHomeScreen(device: Device): boolean {
  return !device.standalone && isAppleTouchDevice(device)
}

/** The card at the top of Plan appears on the first visit it can, and after that only Settings has the steps. */
export function shouldShowInstallHint(device: Device, alreadyShown: boolean): boolean {
  return !alreadyShown && canAddToHomeScreen(device)
}

/** The device this page is running on. */
export function currentDevice(): Device {
  // Safari sets navigator.standalone; other browsers report the display mode from the manifest.
  const standalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches
  return { userAgent: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints, standalone }
}
