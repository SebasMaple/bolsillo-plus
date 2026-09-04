import { describe, expect, it } from 'vitest'
import {
  accountPeriodSummary,
  filterAccountMovements,
  movementDeltaForAccount,
  resolveAccountPeriod,
} from './accountHistory'
import { addDays, addMonthsYmd } from './periods'
import type { Account, Card, Movement } from './types'

const now = '2026-09-04T12:00:00.000Z'
const today = '2026-09-04'

function account(partial: Partial<Account> & Pick<Account, 'id' | 'openingBalance'>): Account {
  return {
    householdId: 'h',
    name: partial.name ?? partial.id,
    type: 'checking',
    bank: null,
    lastFour: null,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
    ...partial,
  }
}

function movement(partial: Partial<Movement> & Pick<Movement, 'id' | 'type' | 'amount'>): Movement {
  return {
    householdId: 'h',
    occurredOn: today,
    description: '',
    accountId: null,
    toAccountId: null,
    cardId: null,
    pocketId: null,
    categoryId: null,
    allocateDirection: null,
    createdBy: 'u',
    voidedAt: null,
    createdAt: now,
    updatedAt: now,
    ...partial,
  }
}

describe('periods helpers', () => {
  it('adds days across month boundaries', () => {
    expect(addDays('2026-09-01', -1)).toBe('2026-08-31')
    expect(addDays('2026-09-04', -6)).toBe('2026-08-29')
  })

  it('adds months and clamps end-of-month days', () => {
    expect(addMonthsYmd('2026-03-31', -1)).toBe('2026-02-28')
    expect(addMonthsYmd('2026-09-04', -3)).toBe('2026-06-04')
  })
})

describe('resolveAccountPeriod', () => {
  it('resolves rolling and calendar windows', () => {
    expect(resolveAccountPeriod('7d', today)).toEqual({ start: '2026-08-29', end: today })
    expect(resolveAccountPeriod('30d', today)).toEqual({ start: '2026-08-06', end: today })
    expect(resolveAccountPeriod('thisMonth', today)).toEqual({ start: '2026-09-01', end: today })
    expect(resolveAccountPeriod('all', today)).toEqual({ start: null, end: today })
  })
})

describe('accountPeriodSummary', () => {
  const chk = account({ id: 'chk', openingBalance: 1_000_000 })
  const loan = account({ id: 'loan', openingBalance: 0 })
  const cards: Card[] = []

  const movements = [
    movement({
      id: 'old',
      type: 'income',
      amount: 200_000,
      accountId: 'chk',
      occurredOn: '2026-07-01',
    }),
    movement({
      id: 'in',
      type: 'income',
      amount: 100_000,
      accountId: 'chk',
      occurredOn: '2026-09-02',
    }),
    movement({
      id: 'out',
      type: 'expense',
      amount: 40_000,
      accountId: 'chk',
      occurredOn: '2026-09-03',
    }),
    movement({
      id: 'xfer',
      type: 'transfer',
      amount: 25_000,
      accountId: 'chk',
      toAccountId: 'loan',
      occurredOn: '2026-09-04',
    }),
  ]

  it('filters movements that touch the account in the period', () => {
    const rows = filterAccountMovements(movements, 'chk', {
      start: '2026-09-01',
      end: today,
    })
    expect(rows.map((m) => m.id)).toEqual(['xfer', 'out', 'in'])
  })

  it('reports opening, closing and change for a window', () => {
    const summary = accountPeriodSummary(chk, movements, cards, {
      start: '2026-09-01',
      end: today,
    })
    // opening: 1_000_000 + 200_000 = 1_200_000
    expect(summary.opening).toBe(1_200_000)
    // closing: 1_200_000 + 100_000 - 40_000 - 25_000 = 1_235_000
    expect(summary.closing).toBe(1_235_000)
    expect(summary.change).toBe(35_000)
    expect(summary.rows).toHaveLength(3)
  })

  it('signs deltas relative to the account', () => {
    expect(movementDeltaForAccount(movements[1]!, 'chk', cards)).toBe(100_000)
    expect(movementDeltaForAccount(movements[2]!, 'chk', cards)).toBe(-40_000)
    expect(movementDeltaForAccount(movements[3]!, 'chk', cards)).toBe(-25_000)
    expect(movementDeltaForAccount(movements[3]!, 'loan', cards)).toBe(25_000)
  })
})
