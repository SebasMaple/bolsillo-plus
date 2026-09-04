import { describe, expect, it } from 'vitest'
import { calendarDaysBetween, formatDayLabel } from './formatDay'

describe('calendarDaysBetween', () => {
  it('counts whole days across months', () => {
    expect(calendarDaysBetween('2026-09-04', '2026-09-04')).toBe(0)
    expect(calendarDaysBetween('2026-09-03', '2026-09-04')).toBe(1)
    expect(calendarDaysBetween('2026-08-29', '2026-09-04')).toBe(6)
    expect(calendarDaysBetween('2026-09-05', '2026-09-04')).toBe(-1)
  })
})

describe('formatDayLabel', () => {
  const today = '2026-09-04'
  const t = (key: string, options?: Record<string, unknown>) => {
    if (key === 'common.today') return 'Today'
    if (key === 'common.yesterday') return 'Yesterday'
    if (key === 'common.tomorrow') return 'Tomorrow'
    if (key === 'common.daysAgo') return `${options?.count} days ago`
    if (key === 'common.inDays') return `In ${options?.count} days`
    return key
  }

  it('uses relative labels for recent days', () => {
    expect(formatDayLabel('2026-09-04', { today, locale: 'en', t })).toBe('Today')
    expect(formatDayLabel('2026-09-03', { today, locale: 'en', t })).toBe('Yesterday')
    expect(formatDayLabel('2026-09-02', { today, locale: 'en', t })).toBe('2 days ago')
    expect(formatDayLabel('2026-09-05', { today, locale: 'en', t })).toBe('Tomorrow')
  })

  it('falls back to absolute dates past the relative window', () => {
    const label = formatDayLabel('2026-08-01', {
      today,
      locale: 'en',
      t,
      relativeMaxDays: 13,
    })
    expect(label).not.toContain('ago')
    expect(label.toLowerCase()).toMatch(/aug/)
  })
})
