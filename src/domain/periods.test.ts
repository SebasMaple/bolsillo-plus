import { describe, expect, it } from 'vitest'
import { remainingDaysInMonth } from './periods'

describe('remainingDaysInMonth', () => {
  it('includes today (last day of month is 1)', () => {
    expect(remainingDaysInMonth('2026-09-30')).toBe(1)
    expect(remainingDaysInMonth('2026-09-29')).toBe(2)
    expect(remainingDaysInMonth('2026-09-01')).toBe(30)
  })

  it('handles February in a non-leap year', () => {
    expect(remainingDaysInMonth('2026-02-28')).toBe(1)
  })
})
