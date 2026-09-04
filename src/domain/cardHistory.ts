import {
  ACCOUNT_PERIODS,
  resolveAccountPeriod,
  type AccountPeriodBounds,
  type AccountPeriodId,
} from './accountHistory'
import { creditCardBalance } from './balances'
import type { Card, Movement } from './types'

export type CardPeriodId = AccountPeriodId
export type CardPeriodBounds = AccountPeriodBounds

export const CARD_PERIODS = ACCOUNT_PERIODS
export const resolveCardPeriod = resolveAccountPeriod

/** Movements tagged to this card (charges and payments). */
export function movementTouchesCard(movement: Movement, cardId: string): boolean {
  return movement.cardId === cardId
}

/**
 * Signed debt impact on a credit card: expenses raise debt (+), payments lower it (−).
 */
export function movementDeltaForCard(movement: Movement, cardId: string): number {
  if (movement.voidedAt || movement.cardId !== cardId) return 0
  if (movement.type === 'expense') return movement.amount
  if (movement.type === 'transfer') return -movement.amount
  return 0
}

export function filterCardMovements(
  movements: Movement[],
  cardId: string,
  bounds: CardPeriodBounds,
): Movement[] {
  return movements
    .filter((m) => movementTouchesCard(m, cardId))
    .filter((m) => {
      if (bounds.start && m.occurredOn < bounds.start) return false
      if (m.occurredOn > bounds.end) return false
      return true
    })
    .sort((a, b) => b.occurredOn.localeCompare(a.occurredOn) || b.createdAt.localeCompare(a.createdAt))
}

export function creditCardBalanceAsOf(
  card: Card,
  movements: Movement[],
  asOfYmd: string,
): number {
  return creditCardBalance(
    card,
    movements.filter((m) => m.occurredOn <= asOfYmd),
  )
}

export function creditCardBalanceBefore(
  card: Card,
  movements: Movement[],
  startYmd: string | null,
): number {
  if (card.kind !== 'credit') return 0
  if (!startYmd) return card.openingBalance
  return creditCardBalance(
    card,
    movements.filter((m) => m.occurredOn < startYmd),
  )
}

export function cardPeriodSummary(
  card: Card,
  movements: Movement[],
  bounds: CardPeriodBounds,
): { opening: number; closing: number; change: number; rows: Movement[] } {
  const rows = filterCardMovements(movements, card.id, bounds)
  if (card.kind !== 'credit') {
    return { opening: 0, closing: 0, change: 0, rows }
  }
  const opening = creditCardBalanceBefore(card, movements, bounds.start)
  const closing = creditCardBalanceAsOf(card, movements, bounds.end)
  return { opening, closing, change: closing - opening, rows }
}
