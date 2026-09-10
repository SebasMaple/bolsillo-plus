import type { Card, CardUsageStatus, Movement } from './types'
import { monthBounds, monthKey, remainingDaysInMonth } from './periods'
import { isLive } from './balances'

export interface CardUsage {
  cardId: string
  uses: number
  required: number
  remainingUses: number
  remainingDays: number
  status: CardUsageStatus
}

/** One pass: cardId → expense count in the month. */
export function cardUseCountsForMonth(
  movements: Movement[],
  yearMonth: string,
): Map<string, number> {
  const { start, end } = monthBounds(yearMonth)
  const counts = new Map<string, number>()
  for (const movement of movements) {
    if (!isLive(movement) || movement.type !== 'expense' || !movement.cardId) continue
    if (movement.occurredOn < start || movement.occurredOn > end) continue
    counts.set(movement.cardId, (counts.get(movement.cardId) ?? 0) + 1)
  }
  return counts
}

export function countCardUses(
  cardId: string,
  movements: Movement[],
  yearMonth: string,
): number {
  return cardUseCountsForMonth(movements, yearMonth).get(cardId) ?? 0
}

export function cardUsageFromUses(
  card: Card,
  uses: number,
  todayYmd: string,
  yearMonth: string = monthKey(todayYmd),
): CardUsage {
  const required = card.minUsesPerPeriod ?? 0
  const remainingDays =
    monthKey(todayYmd) === yearMonth ? remainingDaysInMonth(todayYmd) : 0
  const remainingUses = Math.max(0, required - uses)
  const monthIsCurrent = monthKey(todayYmd) === yearMonth
  const monthIsPast = yearMonth < monthKey(todayYmd)

  let status: CardUsageStatus = 'none'
  if (required > 0) {
    if (uses >= required) status = 'ok'
    else if (monthIsPast || (monthIsCurrent && remainingDays === 0)) status = 'missed'
    else if (remainingDays <= remainingUses || remainingDays <= 7) status = 'risk'
    else status = 'progress'
  }

  return {
    cardId: card.id,
    uses,
    required,
    remainingUses,
    remainingDays,
    status,
  }
}

export function cardUsageForMonth(
  card: Card,
  movements: Movement[],
  todayYmd: string,
  yearMonth: string = monthKey(todayYmd),
): CardUsage {
  return cardUsageFromUses(
    card,
    countCardUses(card.id, movements, yearMonth),
    todayYmd,
    yearMonth,
  )
}

/** One movement scan → usage for every card (list screens). */
export function cardUsagesForMonth(
  cards: Card[],
  movements: Movement[],
  todayYmd: string,
  yearMonth: string = monthKey(todayYmd),
): Map<string, CardUsage> {
  const counts = cardUseCountsForMonth(movements, yearMonth)
  const map = new Map<string, CardUsage>()
  for (const card of cards) {
    map.set(card.id, cardUsageFromUses(card, counts.get(card.id) ?? 0, todayYmd, yearMonth))
  }
  return map
}
