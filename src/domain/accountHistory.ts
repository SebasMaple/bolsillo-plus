import { accountBalance } from './balances'
import { addDays, addMonthsYmd, monthBounds, monthKey } from './periods'
import type { Account, Card, Movement } from './types'

export type AccountPeriodId = '7d' | '30d' | 'thisMonth' | '3m' | '6m' | '1y' | 'all'

export const ACCOUNT_PERIODS: AccountPeriodId[] = [
  'all',
  '7d',
  '30d',
  'thisMonth',
  '3m',
  '6m',
  '1y',
]

export interface AccountPeriodBounds {
  /** Inclusive start YYYY-MM-DD, or null for all time. */
  start: string | null
  /** Inclusive end YYYY-MM-DD. */
  end: string
}

export function resolveAccountPeriod(id: AccountPeriodId, today: string): AccountPeriodBounds {
  switch (id) {
    case '7d':
      return { start: addDays(today, -6), end: today }
    case '30d':
      return { start: addDays(today, -29), end: today }
    case 'thisMonth':
      return { start: monthBounds(monthKey(today)).start, end: today }
    case '3m':
      return { start: addMonthsYmd(today, -3), end: today }
    case '6m':
      return { start: addMonthsYmd(today, -6), end: today }
    case '1y':
      return { start: addMonthsYmd(today, -12), end: today }
    case 'all':
      return { start: null, end: today }
  }
}

/** True when the movement affects this account's cash balance (either side of a transfer). */
export function movementTouchesAccount(movement: Movement, accountId: string): boolean {
  if (movement.type === 'pocket_allocate') return false
  return movement.accountId === accountId || movement.toAccountId === accountId
}

/**
 * Signed cash impact of a live movement on an account.
 * Credit-card expenses are 0 for the bank (debt lives on the card).
 */
export function movementDeltaForAccount(
  movement: Movement,
  accountId: string,
  cards: Card[],
): number {
  if (movement.voidedAt || movement.type === 'pocket_allocate') return 0
  if (movement.type === 'income' && movement.accountId === accountId) return movement.amount
  if (movement.type === 'expense') {
    if (movement.cardId) {
      const card = cards.find((c) => c.id === movement.cardId)
      if (card?.kind === 'credit') return 0
    }
    if (movement.accountId === accountId) return -movement.amount
    return 0
  }
  if (movement.type === 'transfer') {
    if (movement.accountId === accountId) return -movement.amount
    if (movement.toAccountId === accountId) return movement.amount
  }
  return 0
}

export function filterAccountMovements(
  movements: Movement[],
  accountId: string,
  bounds: AccountPeriodBounds,
): Movement[] {
  return movements
    .filter((m) => movementTouchesAccount(m, accountId))
    .filter((m) => {
      if (bounds.start && m.occurredOn < bounds.start) return false
      if (m.occurredOn > bounds.end) return false
      return true
    })
    .sort((a, b) => b.occurredOn.localeCompare(a.occurredOn) || b.createdAt.localeCompare(a.createdAt))
}

/** Balance at the end of `asOfYmd` (inclusive). */
export function accountBalanceAsOf(
  account: Account,
  movements: Movement[],
  cards: Card[],
  asOfYmd: string,
): number {
  return accountBalance(
    account,
    movements.filter((m) => m.occurredOn <= asOfYmd),
    cards,
  )
}

/** Balance just before `startYmd` (exclusive). If start is null, returns openingBalance. */
export function accountBalanceBefore(
  account: Account,
  movements: Movement[],
  cards: Card[],
  startYmd: string | null,
): number {
  if (!startYmd) return account.openingBalance
  return accountBalance(
    account,
    movements.filter((m) => m.occurredOn < startYmd),
    cards,
  )
}

export function accountPeriodSummary(
  account: Account,
  movements: Movement[],
  cards: Card[],
  bounds: AccountPeriodBounds,
): { opening: number; closing: number; change: number; rows: Movement[] } {
  const opening = accountBalanceBefore(account, movements, cards, bounds.start)
  const closing = accountBalanceAsOf(account, movements, cards, bounds.end)
  const rows = filterAccountMovements(movements, account.id, bounds)
  return { opening, closing, change: closing - opening, rows }
}
