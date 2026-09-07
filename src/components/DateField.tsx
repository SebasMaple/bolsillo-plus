import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { addMonths, monthBounds, monthKey, zonedYmd } from '../domain/periods'
import { Field } from './ui'

type PickerMode = 'days' | 'months' | 'years'

const WEEKS = 6
const DAY_CELL = 36 // h-9
const GRID_GAP = 2 // gap-0.5
/** Stable body height so month length / mode switches don’t jump the popover. */
const BODY_HEIGHT = WEEKS * DAY_CELL + (WEEKS - 1) * GRID_GAP
const PANEL_ESTIMATE = 56 + 28 + 4 + BODY_HEIGHT + 48

function parseYmd(ymd: string): { y: number; m: number; d: number } {
  const [y, m, d] = ymd.split('-').map(Number)
  return { y, m, d }
}

function formatYmd(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

function monthKeyFrom(y: number, m: number): string {
  return `${y}-${String(m).padStart(2, '0')}`
}

/** Monday-first weekday index 0..6 for a UTC calendar date. */
function mondayIndex(y: number, m: number, d: number): number {
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay() // 0=Sun
  return (dow + 6) % 7
}

function decadeStart(year: number): number {
  return Math.floor(year / 10) * 10
}

export function DateField({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string
  value: string
  onChange: (ymd: string) => void
  disabled?: boolean
}) {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<PickerMode>('days')
  const [viewMonth, setViewMonth] = useState(() => monthKey(value || zonedYmd()))
  const [popover, setPopover] = useState<{ top: number; left: number; width: number } | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const listId = useId()
  const today = zonedYmd()
  const viewYear = Number(viewMonth.slice(0, 4))
  const viewMonthNum = Number(viewMonth.slice(5, 7))

  useEffect(() => {
    if (!open) return
    setViewMonth(monthKey(value || today))
    setMode('days')
  }, [open, value, today])

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) {
      setPopover(null)
      return
    }

    function place() {
      const trigger = triggerRef.current
      if (!trigger) return
      const rect = trigger.getBoundingClientRect()
      const width = Math.min(rect.width, 320)
      const gap = 8
      const left = Math.min(
        Math.max(8, rect.left + rect.width / 2 - width / 2),
        window.innerWidth - width - 8,
      )
      const openUp = rect.top >= PANEL_ESTIMATE + gap + 8
      const top = openUp ? rect.top - PANEL_ESTIMATE - gap : rect.bottom + gap
      setPopover({ top, left, width })
    }

    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node
      if (rootRef.current?.contains(target)) return
      if (popoverRef.current?.contains(target)) return
      setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        if (mode !== 'days') setMode('days')
        else setOpen(false)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, mode])

  const display = useMemo(() => {
    if (!value) return ''
    const { y, m, d } = parseYmd(value)
    return new Intl.DateTimeFormat(i18n.language, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(y, m - 1, d)))
  }, [value, i18n.language])

  const monthNames = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) =>
        new Intl.DateTimeFormat(i18n.language, { month: 'short', timeZone: 'UTC' }).format(
          new Date(Date.UTC(2024, i, 1)),
        ),
      ),
    [i18n.language],
  )

  const monthTitle = useMemo(() => {
    return new Intl.DateTimeFormat(i18n.language, {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(viewYear, viewMonthNum - 1, 1)))
  }, [viewYear, viewMonthNum, i18n.language])

  const weekdays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) =>
      new Intl.DateTimeFormat(i18n.language, { weekday: 'narrow', timeZone: 'UTC' }).format(
        new Date(Date.UTC(2024, 0, 1 + i)),
      ),
    )
  }, [i18n.language])

  const days = useMemo(() => {
    const { lastDay } = monthBounds(viewMonth)
    const [y, m] = viewMonth.split('-').map(Number)
    const lead = mondayIndex(y, m, 1)
    const cells: ({ ymd: string; day: number } | null)[] = []
    for (let i = 0; i < lead; i++) cells.push(null)
    for (let day = 1; day <= lastDay; day++) {
      cells.push({ ymd: formatYmd(y, m, day), day })
    }
    while (cells.length < WEEKS * 7) cells.push(null)
    return cells
  }, [viewMonth])

  const years = useMemo(() => {
    const start = decadeStart(viewYear)
    return Array.from({ length: 12 }, (_, i) => start - 1 + i)
  }, [viewYear])

  function headerNav(delta: number) {
    if (mode === 'days') setViewMonth((m) => addMonths(m, delta))
    else if (mode === 'months') setViewMonth(monthKeyFrom(viewYear + delta, viewMonthNum))
    else setViewMonth(monthKeyFrom(viewYear + delta * 10, viewMonthNum))
  }

  const headerLabel =
    mode === 'days' ? monthTitle : mode === 'months' ? String(viewYear) : `${decadeStart(viewYear)}–${decadeStart(viewYear) + 9}`

  const headerAction =
    mode === 'days'
      ? () => setMode('months')
      : mode === 'months'
        ? () => setMode('years')
        : () => setMode('months')

  const headerAria =
    mode === 'days' ? t('movement.chooseMonth') : mode === 'months' ? t('movement.chooseYear') : t('movement.chooseMonth')

  const prevAria =
    mode === 'years' ? t('movement.prevYear') : mode === 'months' ? t('movement.prevYear') : t('month.prev')
  const nextAria =
    mode === 'years' ? t('movement.nextYear') : mode === 'months' ? t('movement.nextYear') : t('month.next')

  const calendar = open
    ? createPortal(
        <div
          ref={popoverRef}
          id={listId}
          role="dialog"
          aria-label={label}
          className="fixed z-[60] rounded-3xl border border-line bg-elevated p-3 shadow-card"
          style={
            popover
              ? { top: popover.top, left: popover.left, width: popover.width }
              : { top: -9999, left: -9999, visibility: 'hidden' }
          }
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <button
              type="button"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line text-lg text-ink"
              aria-label={prevAria}
              onClick={() => headerNav(-1)}
            >
              ‹
            </button>
            <button
              type="button"
              className="min-w-0 flex-1 truncate rounded-xl px-2 py-1.5 text-center text-sm font-semibold capitalize text-ink transition-colors hover:bg-[var(--bg)]"
              aria-label={headerAria}
              onClick={headerAction}
            >
              {headerLabel}
              {mode !== 'years' ? <span className="ml-1 text-muted">▾</span> : null}
            </button>
            <button
              type="button"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line text-lg text-ink"
              aria-label={nextAria}
              onClick={() => headerNav(1)}
            >
              ›
            </button>
          </div>

          <div className="mb-1 grid h-7 grid-cols-7 gap-0.5">
            {mode === 'days'
              ? weekdays.map((wd, i) => (
                  <span
                    key={`${wd}-${i}`}
                    className="text-center text-[11px] font-semibold uppercase leading-7 text-muted"
                  >
                    {wd}
                  </span>
                ))
              : null}
          </div>

          <div style={{ height: BODY_HEIGHT }} className="overflow-hidden">
            {mode === 'days' ? (
              <div className="grid grid-cols-7 gap-0.5">
                {days.map((cell, i) => {
                  if (!cell) return <span key={`e-${i}`} className="h-9" />
                  const selected = cell.ymd === value
                  const isToday = cell.ymd === today
                  return (
                    <button
                      key={cell.ymd}
                      type="button"
                      onClick={() => {
                        onChange(cell.ymd)
                        setOpen(false)
                      }}
                      className={`flex h-9 items-center justify-center rounded-xl text-sm font-semibold tabular transition-colors ${
                        selected
                          ? 'bg-[var(--solid)] text-[var(--solid-fg)]'
                          : isToday
                            ? 'text-teal'
                            : 'text-ink'
                      }`}
                      style={
                        !selected && isToday
                          ? {
                              background: 'color-mix(in srgb, var(--teal) 12%, var(--bg-elevated))',
                            }
                          : undefined
                      }
                    >
                      {cell.day}
                    </button>
                  )
                })}
              </div>
            ) : null}

            {mode === 'months' ? (
              <div className="grid h-full grid-cols-3 grid-rows-4 gap-1.5">
                {monthNames.map((name, i) => {
                  const month = i + 1
                  const selected = month === viewMonthNum
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => {
                        setViewMonth(monthKeyFrom(viewYear, month))
                        setMode('days')
                      }}
                      className={`rounded-2xl text-sm font-semibold capitalize transition-colors ${
                        selected
                          ? 'bg-[var(--solid)] text-[var(--solid-fg)]'
                          : 'bg-[var(--bg)] text-ink'
                      }`}
                    >
                      {name}
                    </button>
                  )
                })}
              </div>
            ) : null}

            {mode === 'years' ? (
              <div className="grid h-full grid-cols-3 grid-rows-4 gap-1.5">
                {years.map((year) => {
                  const inDecade = year >= decadeStart(viewYear) && year <= decadeStart(viewYear) + 9
                  const selected = year === viewYear
                  return (
                    <button
                      key={year}
                      type="button"
                      onClick={() => {
                        setViewMonth(monthKeyFrom(year, viewMonthNum))
                        setMode('months')
                      }}
                      className={`rounded-2xl text-sm font-semibold tabular transition-colors ${
                        selected
                          ? 'bg-[var(--solid)] text-[var(--solid-fg)]'
                          : inDecade
                            ? 'bg-[var(--bg)] text-ink'
                            : 'text-muted'
                      }`}
                    >
                      {year}
                    </button>
                  )
                })}
              </div>
            ) : null}
          </div>

          <button
            type="button"
            className="mt-2 w-full rounded-2xl py-2 text-sm font-semibold text-teal"
            onClick={() => {
              onChange(today)
              setViewMonth(monthKey(today))
              setMode('days')
              setOpen(false)
            }}
          >
            {t('common.today')}
          </button>
        </div>,
        document.body,
      )
    : null

  return (
    <Field label={label}>
      <div ref={rootRef} className="relative min-w-0 w-full">
        <button
          ref={triggerRef}
          type="button"
          disabled={disabled}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => !disabled && setOpen((v) => !v)}
          className={`flex min-h-touch w-full min-w-0 items-center justify-center rounded-2xl border bg-elevated px-4 text-center text-ink outline-none transition-opacity disabled:opacity-60 ${
            open ? 'border-teal' : 'border-line'
          }`}
        >
          {display}
        </button>
        {calendar}
      </div>
    </Field>
  )
}
