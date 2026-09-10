import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import {
  loadCompanyMovementCounts,
  loadMovementsForAccount,
  loadMovementsForCard,
  loadMovementsForCompany,
  loadMovementsInRange,
  loadRecentMovements,
} from '../data/repo'
import { monthBounds } from '../domain/periods'
import { previousMonthKey, yearOf } from '../domain/monthAnalytics'
import type { Movement } from '../domain/types'
import { useAuth } from '../state/AppProvider'

/**
 * Movements needed for Month analytics: selected month, previous month (compare),
 * and the rest of that calendar year (year chart / average).
 */
export function monthAnalyticsRange(yearMonth: string): { start: string; end: string } {
  const year = yearOf(yearMonth)
  const yearStart = `${year}-01-01`
  const yearEnd = monthBounds(`${year}-12`).end
  const prev = previousMonthKey(yearMonth)
  const prevStart = monthBounds(prev).start
  return {
    start: prevStart < yearStart ? prevStart : yearStart,
    end: yearEnd,
  }
}

/** Live Dexie query for an inclusive date range (compound index). */
export function useMovementsInRange(
  startYmd: string,
  endYmd: string,
): Movement[] | undefined {
  const { householdId } = useAuth()
  return useLiveQuery(async () => {
    if (!householdId) return [] as Movement[]
    return loadMovementsInRange(householdId, startYmd, endYmd)
  }, [householdId, startYmd, endYmd])
}

export function useMonthAnalyticsMovements(yearMonth: string): Movement[] | undefined {
  const { start, end } = useMemo(() => monthAnalyticsRange(yearMonth), [yearMonth])
  return useMovementsInRange(start, end)
}

export function useAccountMovements(accountId: string | undefined): Movement[] | undefined {
  const { householdId } = useAuth()
  return useLiveQuery(async () => {
    if (!householdId || !accountId) return [] as Movement[]
    return loadMovementsForAccount(householdId, accountId)
  }, [householdId, accountId])
}

export function useCardMovements(cardId: string | undefined): Movement[] | undefined {
  const { householdId } = useAuth()
  return useLiveQuery(async () => {
    if (!householdId || !cardId) return [] as Movement[]
    return loadMovementsForCard(householdId, cardId)
  }, [householdId, cardId])
}

export function useCompanyMovements(companyId: string | undefined): Movement[] | undefined {
  const { householdId } = useAuth()
  return useLiveQuery(async () => {
    if (!householdId || !companyId) return [] as Movement[]
    return loadMovementsForCompany(householdId, companyId)
  }, [householdId, companyId])
}

/** Newest live movements for dashboard previews (indexed, capped). */
export function useRecentMovements(limit = 40): Movement[] | undefined {
  const { householdId } = useAuth()
  return useLiveQuery(async () => {
    if (!householdId) return [] as Movement[]
    return loadRecentMovements(householdId, limit)
  }, [householdId, limit])
}

/** companyId → live movement count (independent of MovementsCtx). */
export function useCompanyMovementCounts(): Map<string, number> | undefined {
  const { householdId } = useAuth()
  return useLiveQuery(async () => {
    if (!householdId) return new Map<string, number>()
    return loadCompanyMovementCounts(householdId)
  }, [householdId])
}
