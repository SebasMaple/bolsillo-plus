import type { Category, Movement, MovementType } from './types'
import { isLive } from './balances'
import { categoryMatchesFilter, rootCategoryId } from './categories'
import { addMonths, monthBounds, monthKey } from './periods'

export type MonthCompareMode = 'lastMonth' | 'year'
export type MonthTypeFilter = 'all' | 'expense' | 'income'

export interface MonthFilters {
  accountId: string
  cardId: string
  pocketId: string
  categoryId: string
  companyId: string
  who: string
  type: MonthTypeFilter
}

export const emptyMonthFilters = (): MonthFilters => ({
  accountId: '',
  cardId: '',
  pocketId: '',
  categoryId: '',
  companyId: '',
  who: '',
  type: 'all',
})

export function activeFilterCount(filters: MonthFilters): number {
  let n = 0
  if (filters.accountId) n += 1
  if (filters.cardId) n += 1
  if (filters.pocketId) n += 1
  if (filters.categoryId) n += 1
  if (filters.companyId) n += 1
  if (filters.who) n += 1
  if (filters.type !== 'all') n += 1
  return n
}

export function matchesMonthFilters(
  movement: Movement,
  filters: MonthFilters,
  categories: Category[] = [],
): boolean {
  if (filters.type !== 'all' && movement.type !== filters.type) return false
  if (filters.accountId) {
    const hit =
      movement.accountId === filters.accountId || movement.toAccountId === filters.accountId
    if (!hit) return false
  }
  if (filters.cardId && movement.cardId !== filters.cardId) return false
  if (filters.pocketId && movement.pocketId !== filters.pocketId) return false
  if (
    filters.categoryId &&
    !categoryMatchesFilter(movement.categoryId, filters.categoryId, categories)
  ) {
    return false
  }
  if (filters.companyId && movement.companyId !== filters.companyId) return false
  if (filters.who && movement.createdBy !== filters.who) return false
  return true
}

export function filterMonthMovements(
  movements: Movement[],
  yearMonth: string,
  filters: MonthFilters,
  categories: Category[] = [],
): Movement[] {
  return movements
    .filter((m) => m.occurredOn.startsWith(yearMonth))
    .filter((m) => matchesMonthFilters(m, filters, categories))
    .sort((a, b) => b.occurredOn.localeCompare(a.occurredOn) || b.createdAt.localeCompare(a.createdAt))
}

export function sumByType(
  movements: Movement[],
  type: Extract<MovementType, 'expense' | 'income'>,
): number {
  return movements.reduce((sum, m) => {
    if (!isLive(m) || m.type !== type) return sum
    return sum + m.amount
  }, 0)
}

/** Daily totals for expense (or income) aligned to calendar days 1..lastDay. */
export function dailySeries(
  movements: Movement[],
  yearMonth: string,
  type: Extract<MovementType, 'expense' | 'income'>,
): number[] {
  const { lastDay } = monthBounds(yearMonth)
  const days = Array.from({ length: lastDay }, () => 0)
  for (const m of movements) {
    if (!isLive(m) || m.type !== type || !m.occurredOn.startsWith(yearMonth)) continue
    const day = Number(m.occurredOn.slice(8, 10))
    if (day >= 1 && day <= lastDay) days[day - 1] += m.amount
  }
  return days
}

export function cumulative(series: number[]): number[] {
  let run = 0
  return series.map((v) => {
    run += v
    return run
  })
}

/** Spend/income totals for each month of a calendar year. */
export function yearMonthlyTotals(
  movements: Movement[],
  year: number,
  filters: MonthFilters,
  categories: Category[] = [],
): { spend: number[]; income: number[] } {
  const spend = Array.from({ length: 12 }, () => 0)
  const income = Array.from({ length: 12 }, () => 0)
  const prefix = `${year}-`
  for (const m of movements) {
    if (!isLive(m) || !m.occurredOn.startsWith(prefix)) continue
    if (!matchesMonthFilters(m, filters, categories)) continue
    const monthIdx = Number(m.occurredOn.slice(5, 7)) - 1
    if (monthIdx < 0 || monthIdx > 11) continue
    if (m.type === 'expense') spend[monthIdx] += m.amount
    else if (m.type === 'income') income[monthIdx] += m.amount
  }
  return { spend, income }
}

export function percentDelta(current: number, baseline: number): number | null {
  if (baseline === 0) return current === 0 ? 0 : null
  return Math.round(((current - baseline) / baseline) * 100)
}

/** Average across months 1..throughMonthInclusive, including quiet (zero) months. */
export function yearAverage(totals: number[], throughMonthInclusive: number): number {
  const n = Math.max(1, throughMonthInclusive)
  const slice = totals.slice(0, n)
  if (slice.length === 0) return 0
  return Math.round(slice.reduce((a, b) => a + b, 0) / slice.length)
}

export function previousMonthKey(yearMonth: string): string {
  return addMonths(yearMonth, -1)
}

export function yearOf(yearMonth: string): number {
  return Number(yearMonth.slice(0, 4))
}

export function monthIndex(yearMonth: string): number {
  return Number(yearMonth.slice(5, 7))
}

/** Rolls subcategory spend into the parent for charts. */
export function categorySpendBreakdown(
  movements: Movement[],
  categories: Category[],
): { id: string; name: string; color: string; amount: number }[] {
  const map = new Map<string, number>()
  for (const m of movements) {
    if (!isLive(m) || m.type !== 'expense' || !m.categoryId) continue
    const bucketId = rootCategoryId(m.categoryId, categories)
    map.set(bucketId, (map.get(bucketId) ?? 0) + m.amount)
  }
  return [...map.entries()]
    .map(([id, amount]) => {
      const cat = categories.find((c) => c.id === id)
      return {
        id,
        name: cat?.name ?? id,
        color: cat?.color ?? 'var(--teal)',
        amount,
      }
    })
    .sort((a, b) => b.amount - a.amount)
}

export { monthKey, monthBounds }
