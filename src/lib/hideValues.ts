import { useState } from 'react'

const KEY = 'bolsillo.hideValues'
/** Matches Tailwind `lg` — below this is the mobile shell. */
const MOBILE_MQ = '(max-width: 1023px)'

function isMobileViewport(): boolean {
  if (typeof window === 'undefined') return true
  return window.matchMedia(MOBILE_MQ).matches
}

function read(): boolean {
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

/** Whether monetary amounts should be masked (••••). Persists user toggle. */
export function useHideValues() {
  const [hidden, setHiddenState] = useState(read)

  function setHidden(next: boolean) {
    setHiddenState(next)
    try {
      localStorage.setItem(KEY, next ? '1' : '0')
    } catch {
      /* ignore quota / private mode */
    }
  }

  function toggle() {
    setHidden(!hidden)
  }

  return { hidden, setHidden, toggle } as const
}

/** Fixed mask so amount length does not leak magnitude. */
export const HIDDEN_AMOUNT = '$••••'
