import { describe, expect, it } from 'vitest'
import { cardPeriodSummary, movementDeltaForCard } from './cardHistory'
import type { Card, Movement } from './types'

const now = '2026-09-04T12:00:00.000Z'
const today = '2026-09-04'

function card(partial: Partial<Card> & Pick<Card, 'id' | 'kind'>): Card {
  return {
    householdId: 'h',
    name: partial.name ?? partial.id,
    bank: 'Bancolombia',
    brand: 'visa',
    lastFour: '1234',
    creditLimit: 2_000_000,
    minUsesPerPeriod: null,
    linkedAccountId: null,
    openingBalance: 100_000,
    ownerUserId: null,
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
    companyId: null,
    allocateDirection: null,
    createdBy: 'u',
    voidedAt: null,
    createdAt: now,
    updatedAt: now,
    ...partial,
  }
}

describe('cardPeriodSummary', () => {
  const visa = card({ id: 'visa', kind: 'credit', openingBalance: 100_000 })

  const movements = [
    movement({
      id: 'old',
      type: 'expense',
      amount: 50_000,
      cardId: 'visa',
      occurredOn: '2026-07-01',
    }),
    movement({
      id: 'buy',
      type: 'expense',
      amount: 80_000,
      cardId: 'visa',
      occurredOn: '2026-09-02',
    }),
    movement({
      id: 'pay',
      type: 'transfer',
      amount: 40_000,
      cardId: 'visa',
      accountId: 'chk',
      occurredOn: '2026-09-03',
    }),
  ]

  it('reports debt opening, closing and change', () => {
    const summary = cardPeriodSummary(visa, movements, {
      start: '2026-09-01',
      end: today,
    })
    // opening: 100_000 + 50_000 = 150_000
    expect(summary.opening).toBe(150_000)
    // closing: 150_000 + 80_000 - 40_000 = 190_000
    expect(summary.closing).toBe(190_000)
    expect(summary.change).toBe(40_000)
    expect(summary.rows.map((m) => m.id)).toEqual(['pay', 'buy'])
  })

  it('signs debt deltas', () => {
    expect(movementDeltaForCard(movements[1]!, 'visa')).toBe(80_000)
    expect(movementDeltaForCard(movements[2]!, 'visa')).toBe(-40_000)
  })
})
