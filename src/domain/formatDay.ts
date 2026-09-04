import { zonedYmd } from './periods'

/** Whole calendar days from `fromYmd` to `toYmd` (positive ⇒ toYmd is later). */
export function calendarDaysBetween(fromYmd: string, toYmd: string): number {
  const [y1, m1, d1] = fromYmd.split('-').map(Number)
  const [y2, m2, d2] = toYmd.split('-').map(Number)
  const a = Date.UTC(y1, m1 - 1, d1)
  const b = Date.UTC(y2, m2 - 1, d2)
  return Math.round((b - a) / 86_400_000)
}

type Translate = (key: string, options?: Record<string, unknown>) => string

/**
 * Human day label: Today / Yesterday / N days ago, else a short absolute date.
 * Uses date-only YYYY-MM-DD math in the app timezone for “today”.
 */
export function formatDayLabel(
  ymd: string,
  {
    today = zonedYmd(),
    locale,
    t,
    relativeMaxDays = 13,
  }: {
    today?: string
    locale: string
    t: Translate
    /** Inclusive max |offset| still shown as relative (default ~2 weeks). */
    relativeMaxDays?: number
  },
): string {
  const delta = calendarDaysBetween(ymd, today)
  if (delta === 0) return t('common.today')
  if (delta === 1) return t('common.yesterday')
  if (delta === -1) return t('common.tomorrow')
  if (delta > 1 && delta <= relativeMaxDays) return t('common.daysAgo', { count: delta })
  if (delta < -1 && -delta <= relativeMaxDays) return t('common.inDays', { count: -delta })
  return formatAbsoluteDay(ymd, locale)
}

export function formatAbsoluteDay(ymd: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${ymd}T12:00:00Z`))
}

/** Prefer relative when recent; always safe for range endpoints. */
export function formatDayRangeLabel(
  start: string | null,
  end: string,
  opts: {
    today?: string
    locale: string
    t: Translate
    relativeMaxDays?: number
  },
): string {
  const endLabel = formatDayLabel(end, opts)
  if (!start) return endLabel
  const startLabel = formatDayLabel(start, opts)
  return `${startLabel} → ${endLabel}`
}
