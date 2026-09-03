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

export function countCardUses(
  cardId: string,
  movements: Movement[],
  yearMonth: string,
): number {
  const { start, end } = monthBounds(yearMonth)
  return movements.filter(
    (movement) =>
      isLive(movement) &&
      movement.cardId === cardId &&
      movement.type === 'expense' &&
      movement.occurredOn >= start &&
      movement.occurredOn <= end,
  ).length
}

export function cardUsageForMonth(
  card: Card,
  movements: Movement[],
  todayYmd: string,
  yearMonth: string = monthKey(todayYmd),
): CardUsage {
  const required = card.minUsesPerPeriod ?? 0
  const uses = countCardUses(card.id, movements, yearMonth)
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
