import type { Movement } from './types'

/** Primary list title: concept first, then category / account / type. */
export function movementTitle(
  movement: Pick<Movement, 'description' | 'type'>,
  fallback: { category?: string | null; account?: string | null; typeLabel: string },
): string {
  const concept = movement.description.trim()
  if (concept) return concept
  return fallback.category ?? fallback.account ?? fallback.typeLabel
}
