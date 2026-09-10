import { TIMEZONE } from './types'

export function zonedYmd(date: Date = new Date(), timeZone: string = TIMEZONE): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

export function monthKey(ymd: string): string {
  return ymd.slice(0, 7)
}

export function addMonths(yearMonth: string, delta: number): string {
  const [y, m] = yearMonth.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + delta, 1))
  const year = d.getUTCFullYear()
  const month = String(d.getUTCMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}

/** Shift a calendar YYYY-MM-DD by whole days (date-only, no timezone). */
export function addDays(ymd: string, delta: number): string {
  const [y, m, d] = ymd.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d + delta))
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Shift a calendar YYYY-MM-DD by whole months, clamping the day. */
export function addMonthsYmd(ymd: string, delta: number): string {
  const [y, m, d] = ymd.split('-').map(Number)
  const target = new Date(Date.UTC(y, m - 1 + delta, 1))
  const year = target.getUTCFullYear()
  const month = target.getUTCMonth()
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  const day = Math.min(d, lastDay)
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function monthBounds(yearMonth: string): { start: string; end: string; lastDay: number } {
  const [y, m] = yearMonth.split('-').map(Number)
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const mm = String(m).padStart(2, '0')
  return {
    start: `${y}-${mm}-01`,
    end: `${y}-${mm}-${String(lastDay).padStart(2, '0')}`,
    lastDay,
  }
}

/** Calendar days left in the month including today (last day → 1). */
export function remainingDaysInMonth(todayYmd: string): number {
  const bounds = monthBounds(monthKey(todayYmd))
  const day = Number(todayYmd.slice(8, 10))
  return Math.max(0, bounds.lastDay - day + 1)
}

export function inMonth(ymd: string, yearMonth: string): boolean {
  return monthKey(ymd) === yearMonth
}
