import type { Membership } from './types'

/** Full legal / formal name — avatar initials, settings, activity attribution. */
export function fullNameOf(
  member: Pick<Membership, 'displayName'> | null | undefined,
  fallback = '',
): string {
  return member?.displayName?.trim() || fallback
}

/** Casual name for greetings and chips beside the avatar. */
export function casualNameOf(
  member: Pick<Membership, 'displayName' | 'friendlyName'> | null | undefined,
  fallback = '',
): string {
  const friendly = member?.friendlyName?.trim()
  if (friendly) return friendly
  const full = member?.displayName?.trim()
  if (!full) return fallback
  return full.split(/\s+/).filter(Boolean)[0] ?? full
}
