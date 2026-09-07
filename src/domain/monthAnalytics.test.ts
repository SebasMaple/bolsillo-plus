import { describe, expect, it } from 'vitest'
import {
  categorySpendBreakdown,
  cumulative,
  dailySeries,
  emptyMonthFilters,
  filterMonthMovements,
  percentDelta,
  yearAverage,
  yearMonthlyTotals,
} from './monthAnalytics'
import type { Category, Movement } from './types'

const now = '2026-09-02T12:00:00.000Z'

function movement(partial: Partial<Movement> & Pick<Movement, 'id' | 'type' | 'amount' | 'occurredOn'>): Movement {
  return {
    householdId: 'h',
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

function cat(id: string, name: string, parentCategoryId: string | null = null): Category {
  return {
    id,
    householdId: 'h',
    name,
    kind: 'expense',
    icon: 'food',
    color: '#C45C26',
    parentCategoryId,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  }
}

describe('monthAnalytics', () => {
  const movements = [
    movement({ id: '1', type: 'expense', amount: 1000, occurredOn: '2026-09-01', categoryId: 'food' }),
    movement({ id: '2', type: 'expense', amount: 2000, occurredOn: '2026-09-03', categoryId: 'food' }),
    movement({ id: '3', type: 'income', amount: 5000, occurredOn: '2026-09-05' }),
    movement({ id: '4', type: 'expense', amount: 1500, occurredOn: '2026-08-10' }),
    movement({ id: '5', type: 'expense', amount: 800, occurredOn: '2026-09-03', voidedAt: now }),
  ]

  it('filters movements for a month', () => {
    const rows = filterMonthMovements(movements, '2026-09', emptyMonthFilters())
    expect(rows.map((m) => m.id)).toEqual(['3', '2', '5', '1'])
  })

  it('builds cumulative daily spend', () => {
    const daily = cumulative(dailySeries(movements, '2026-09', 'expense'))
    expect(daily[0]).toBe(1000)
    expect(daily[1]).toBe(1000)
    expect(daily[2]).toBe(3000)
    expect(daily[29]).toBe(3000)
  })

  it('computes year monthly totals with filters', () => {
    const { spend, income } = yearMonthlyTotals(movements, 2026, emptyMonthFilters())
    expect(spend[7]).toBe(1500)
    expect(spend[8]).toBe(3000)
    expect(income[8]).toBe(5000)
  })

  it('percent delta and year average', () => {
    expect(percentDelta(120, 100)).toBe(20)
    expect(percentDelta(80, 100)).toBe(-20)
    expect(percentDelta(50, 0)).toBe(null)
    expect(yearAverage([0, 100, 200, 0], 3)).toBe(150)
  })

  it('rolls subcategory spend into parent', () => {
    const categories = [
      cat('food', 'Alimentación'),
      cat('market', 'Mercado', 'food'),
      cat('rest', 'Restaurante', 'food'),
    ]
    const rows = [
      movement({ id: 'a', type: 'expense', amount: 1000, occurredOn: '2026-09-01', categoryId: 'market' }),
      movement({ id: 'b', type: 'expense', amount: 500, occurredOn: '2026-09-02', categoryId: 'rest' }),
      movement({ id: 'c', type: 'expense', amount: 200, occurredOn: '2026-09-03', categoryId: 'food' }),
    ]
    const breakdown = categorySpendBreakdown(rows, categories)
    expect(breakdown).toEqual([
      { id: 'food', name: 'Alimentación', color: '#C45C26', amount: 1700 },
    ])
  })

  it('filters by parent include children', () => {
    const categories = [
      cat('food', 'Alimentación'),
      cat('market', 'Mercado', 'food'),
    ]
    const rows = [
      movement({ id: 'a', type: 'expense', amount: 1000, occurredOn: '2026-09-01', categoryId: 'market' }),
      movement({ id: 'b', type: 'expense', amount: 500, occurredOn: '2026-09-02', categoryId: 'other' }),
    ]
    const filtered = filterMonthMovements(
      rows,
      '2026-09',
      { ...emptyMonthFilters(), categoryId: 'food' },
      categories,
    )
    expect(filtered.map((m) => m.id)).toEqual(['a'])
  })

  it('filters by companyId', () => {
    const rows = [
      movement({
        id: 'a',
        type: 'expense',
        amount: 1000,
        occurredOn: '2026-09-01',
        companyId: 'co1',
      }),
      movement({
        id: 'b',
        type: 'expense',
        amount: 500,
        occurredOn: '2026-09-02',
        companyId: 'co2',
      }),
      movement({ id: 'c', type: 'expense', amount: 200, occurredOn: '2026-09-03' }),
    ]
    const filtered = filterMonthMovements(rows, '2026-09', {
      ...emptyMonthFilters(),
      companyId: 'co1',
    })
    expect(filtered.map((m) => m.id)).toEqual(['a'])
  })
})
