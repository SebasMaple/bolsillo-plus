/**
 * Lightweight dev-only logger.
 * All calls are no-ops in production builds so zero overhead ships to users.
 *
 * Usage:
 *   import { log } from '../lib/log'
 *   log('auth', 'user resolved', { id, email })
 *
 * In the browser DevTools console you can filter by the tag, e.g. "auth" or "router".
 */

const IS_DEV = import.meta.env.DEV

const COLORS: Record<string, string> = {
  auth:     '#0e5c55',  // teal
  router:   '#7c3aed',  // purple
  household:'#b45309',  // amber
  snapshot: '#0369a1',  // blue
  sync:     '#0f7a4a',  // green
  db:       '#6b7280',  // gray
}

function color(tag: string) {
  return COLORS[tag] ?? '#374151'
}

/** Emit a labelled console.log – dev only. */
export function log(tag: string, message: string, data?: unknown) {
  if (!IS_DEV) return
  const c = color(tag)
  if (data !== undefined) {
    console.log(
      `%c[${tag}]%c ${message}`,
      `color:${c};font-weight:700`,
      'color:inherit',
      data,
    )
  } else {
    console.log(
      `%c[${tag}]%c ${message}`,
      `color:${c};font-weight:700`,
      'color:inherit',
    )
  }
}

/** Emit a labelled console.warn – dev only. */
export function logWarn(tag: string, message: string, data?: unknown) {
  if (!IS_DEV) return
  const c = color(tag)
  if (data !== undefined) {
    console.warn(`%c[${tag}]%c ${message}`, `color:${c};font-weight:700`, 'color:inherit', data)
  } else {
    console.warn(`%c[${tag}]%c ${message}`, `color:${c};font-weight:700`, 'color:inherit')
  }
}

/** Emit a labelled console.error – dev only. */
export function logError(tag: string, message: string, err?: unknown) {
  if (!IS_DEV) return
  const c = color(tag)
  console.error(`%c[${tag}]%c ${message}`, `color:${c};font-weight:700`, 'color:inherit', err)
}
