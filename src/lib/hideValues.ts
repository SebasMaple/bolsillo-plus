const KEY = 'bolsillo.hideValues'
/** Matches Tailwind `lg` — below this is the mobile shell. */
const MOBILE_MQ = '(max-width: 1023px)'

function isMobileViewport(): boolean {
  if (typeof window === 'undefined') return true
  return window.matchMedia(MOBILE_MQ).matches
}

export function readHideValues(): boolean {
  try {
    const stored = localStorage.getItem(KEY)
    if (stored === '1') return true
    if (stored === '0') return false
  } catch {
    /* ignore */
  }
  // Default: hide on mobile, show on web/desktop.
  return isMobileViewport()
}

export function writeHideValues(hidden: boolean) {
  try {
    localStorage.setItem(KEY, hidden ? '1' : '0')
  } catch {
    /* ignore quota / private mode */
  }
}

/** Fixed mask so amount length does not leak magnitude. */
export const HIDDEN_AMOUNT = '$••••'
