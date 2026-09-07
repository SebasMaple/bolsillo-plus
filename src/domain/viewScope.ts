import type { Account, Card, Movement, Property } from './types'

export type ViewScope = { mode: 'household' } | { mode: 'person'; userId: string }

/** Accounts visible for the current view scope. */
export function filterAccounts(accounts: Account[], scope: ViewScope): Account[] {
  if (scope.mode === 'household') return accounts
  return accounts.filter((a) => a.ownerUserId === scope.userId)
}

/** Cards visible for the current view scope. */
export function filterCards(cards: Card[], scope: ViewScope): Card[] {
  if (scope.mode === 'household') return cards
  return cards.filter((c) => c.ownerUserId === scope.userId)
}

/** Property visible for the current view scope. */
export function filterProperties(properties: Property[], scope: ViewScope): Property[] {
  if (scope.mode === 'household') return properties
  return properties.filter((p) => p.ownerUserId === scope.userId)
}

/** True when a movement touches any scoped account or card. */
export function movementInScope(
  movement: Movement,
  accountIds: ReadonlySet<string>,
  cardIds: ReadonlySet<string>,
): boolean {
  if (movement.accountId && accountIds.has(movement.accountId)) return true
  if (movement.toAccountId && accountIds.has(movement.toAccountId)) return true
  if (movement.cardId && cardIds.has(movement.cardId)) return true
  return false
}

/**
 * Movements that touch scoped accounts/cards (for spend/income/lists).
 * Household mode returns the full list. Balance math should still use all movements.
 */
export function filterMovementsForScope(
  movements: Movement[],
  accounts: Account[],
  cards: Card[],
  scope: ViewScope,
): Movement[] {
  if (scope.mode === 'household') return movements
  const scopedAccounts = filterAccounts(accounts, scope)
  const scopedCards = filterCards(cards, scope)
  const accountIds = new Set(scopedAccounts.map((a) => a.id))
  const cardIds = new Set(scopedCards.map((c) => c.id))
  return movements.filter((m) => movementInScope(m, accountIds, cardIds))
}

/** Resolve a persisted preference against current household memberships. */
export function resolveViewScope(
  stored: string,
  membershipUserIds: ReadonlySet<string>,
): ViewScope {
  if (stored === 'household' || !stored) return { mode: 'household' }
  if (membershipUserIds.has(stored)) return { mode: 'person', userId: stored }
  return { mode: 'household' }
}
