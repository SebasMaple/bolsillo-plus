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

export function remainingDaysInMonth(todayYmd: string): number {
  const bounds = monthBounds(monthKey(todayYmd))
  const day = Number(todayYmd.slice(8, 10))
  return Math.max(0, bounds.lastDay - day)
}

export function inMonth(ymd: string, yearMonth: string): boolean {
  return monthKey(ymd) === yearMonth
}
