import { useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatCop } from '../domain/money'
import type { MonthCompareMode } from '../domain/monthAnalytics'
import { Sheet } from './ui'

export type DayPoint = {
  day: number
  /** Cumulative total through this day. */
  current: number
  /** That day's amount alone. */
  dayAmount: number
  compare: number
  compareDay: number
}

export type DayDetailItem = {
  id: string
  label: string
  amount: number
  color?: string
}

export type DayDetail = {
  amount: number
  items: DayDetailItem[]
}

type MonthPoint = { month: number; spend: number; income: number; active: boolean }

export function MonthChart({
  mode,
  daily,
  yearly,
  monthLabel,
  compareLabel,
  accent = 'teal',
  dayDetails = {},
}: {
  mode: MonthCompareMode
  daily: DayPoint[]
  yearly: MonthPoint[]
  monthLabel: string
  compareLabel: string
  accent?: 'teal' | 'ok'
  dayDetails?: Record<number, DayDetail>
}) {
  if (mode === 'year') {
    return <YearBars points={yearly} />
  }
  return (
    <DailyArea
      points={daily}
      monthLabel={monthLabel}
      compareLabel={compareLabel}
      accent={accent}
      dayDetails={dayDetails}
    />
  )
}

function DailyArea({
  points,
  monthLabel,
  compareLabel,
  accent,
  dayDetails,
}: {
  points: DayPoint[]
  monthLabel: string
  compareLabel: string
  accent: 'teal' | 'ok'
  dayDetails: Record<number, DayDetail>
}) {
  const { t } = useTranslation()
  const gradId = useId().replace(/:/g, '')
  const [active, setActive] = useState<number | null>(null)
  const [pinnedDay, setPinnedDay] = useState<number | null>(null)
  const stroke = accent === 'ok' ? 'var(--ok)' : 'var(--teal)'
  const tipClass = accent === 'ok' ? 'text-ok' : 'text-teal'

  const { pathCurrent, pathCompare, areaCurrent, maxY, ticks } = useMemo(() => {
    const maxVal = Math.max(
      1,
      ...points.map((p) => p.current),
      ...points.map((p) => p.compare),
    )
    const w = 100
    const h = 56
    const padTop = 4
    const padBottom = 2
    const usable = h - padTop - padBottom
    const xAt = (i: number) => (points.length <= 1 ? 0 : (i / (points.length - 1)) * w)
    const yAt = (v: number) => padTop + usable - (v / maxVal) * usable

    const line = (key: 'current' | 'compare') =>
      points
        .map((p, i) => `${i === 0 ? 'M' : 'L'}${xAt(i).toFixed(2)},${yAt(p[key]).toFixed(2)}`)
        .join(' ')

    const area =
      points.length === 0
        ? ''
        : `${line('current')} L${xAt(points.length - 1).toFixed(2)},${(h - padBottom).toFixed(2)} L0,${(h - padBottom).toFixed(2)} Z`

    const lastDay = points.length
    const nextTicks: number[] = []
    if (lastDay > 0) {
      nextTicks.push(1)
      for (let d = 5; d < lastDay; d += 5) nextTicks.push(d)
      if (nextTicks[nextTicks.length - 1] !== lastDay) nextTicks.push(lastDay)
    }

    return {
      pathCurrent: line('current'),
      pathCompare: line('compare'),
      areaCurrent: area,
      maxY: maxVal,
      ticks: nextTicks,
    }
  }, [points])

  const tip = active != null ? points[active] : null
  const tipX =
    tip == null || points.length <= 1 ? 50 : (active! / (points.length - 1)) * 100
  const tipYPct =
    tip == null ? 0 : ((4 + 50 - (tip.current / Math.max(maxY, 1)) * 50) / 64) * 100
  // Keep the popup beside the marker so the circle stays visible under the cursor.
  const tipOnLeft = tipX >= 55
  const detail = tip ? dayDetails[tip.day] : undefined
  const previewItems = detail?.items.slice(0, 2) ?? []

  function openDay(day: number) {
    setPinnedDay(day)
  }

  const pinned = pinnedDay != null ? dayDetails[pinnedDay] : undefined

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3 text-xs text-muted">
        <div className="flex flex-wrap items-center gap-3">
          <LegendDot color={stroke} label={monthLabel} />
          <LegendDot color="var(--ink-muted)" dashed label={compareLabel} />
        </div>
        <span className="tabular">{formatCompact(maxY)}</span>
      </div>

      <div
        className="relative"
        onPointerLeave={() => {
          if (pinnedDay == null) setActive(null)
        }}
      >
        <svg
          viewBox="0 0 100 64"
          preserveAspectRatio="none"
          className="h-40 w-full"
          role="img"
          aria-label={t('month.chartDaily')}
        >
          <defs>
            <linearGradient id={`fill-${gradId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={stroke} stopOpacity="0.35" />
              <stop offset="100%" stopColor={stroke} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0.25, 0.5, 0.75].map((f) => (
            <line
              key={f}
              x1="0"
              x2="100"
              y1={4 + (56 - 6) * (1 - f)}
              y2={4 + (56 - 6) * (1 - f)}
              stroke="var(--line)"
              strokeWidth="0.35"
              vectorEffect="non-scaling-stroke"
            />
          ))}

          {pathCompare ? (
            <path
              d={pathCompare}
              fill="none"
              stroke="var(--ink-muted)"
              strokeWidth="1.5"
              strokeDasharray="4 3"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.7"
              vectorEffect="non-scaling-stroke"
            />
          ) : null}

          {areaCurrent ? <path d={areaCurrent} fill={`url(#fill-${gradId})`} /> : null}

          {pathCurrent ? (
            <path
              d={pathCurrent}
              fill="none"
              stroke={stroke}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          ) : null}

          {tip ? (
            <line
              x1={tipX}
              x2={tipX}
              y1="2"
              y2="58"
              stroke="var(--ink)"
              strokeWidth="1"
              opacity="0.25"
              vectorEffect="non-scaling-stroke"
            />
          ) : null}

          {points.map((p, i) => {
            const x = points.length <= 1 ? 0 : (i / (points.length - 1)) * 100
            const step = points.length <= 1 ? 100 : 100 / Math.max(points.length - 1, 1)
            return (
              <rect
                key={p.day}
                x={x - step / 2}
                y="0"
                width={step}
                height="58"
                fill="transparent"
                className="cursor-pointer"
                onPointerDown={() => setActive(i)}
                onPointerEnter={() => setActive(i)}
                onClick={() => openDay(p.day)}
              />
            )
          })}
        </svg>

        {tip ? (
          <>
            <div
              className="pointer-events-none absolute z-10 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
              style={{
                left: `${tipX}%`,
                top: `${tipYPct}%`,
                background: stroke,
                borderColor: 'var(--bg-elevated)',
              }}
            />
            <div
              className="pointer-events-none absolute z-20 max-w-[11.5rem] rounded-2xl border border-line bg-elevated px-3 py-2 text-left shadow-card"
              style={{
                left: `${tipX}%`,
                top: `${tipYPct}%`,
                transform: tipOnLeft
                  ? 'translate(calc(-100% - 14px), -50%)'
                  : 'translate(14px, -50%)',
              }}
            >
              <p className="text-[11px] text-muted">{t('month.dayN', { day: tip.day })}</p>
              <p className={`font-serif text-base tabular leading-tight ${tipClass}`}>
                {formatCop(tip.dayAmount)}
              </p>
              <p className="mt-0.5 text-[11px] text-muted tabular">
                {t('month.cumulative')}: {formatCop(tip.current)}
              </p>
              <p className="text-[11px] text-muted tabular">
                {compareLabel}: {formatCop(tip.compareDay)}
              </p>
              {previewItems.length > 0 ? (
                <ul className="mt-1.5 space-y-0.5 border-t border-line pt-1.5">
                  {previewItems.map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="min-w-0 truncate text-muted">{item.label}</span>
                      <span className="shrink-0 tabular">{formatCop(item.amount)}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              <p className="mt-1.5 text-[11px] font-medium text-teal">
                {tip.dayAmount === 0 && previewItems.length === 0
                  ? t('month.noDayMovements')
                  : t('month.tapForDetails')}
              </p>
            </div>
          </>
        ) : null}
      </div>

      <div className="relative mt-1 h-4 text-[11px] text-muted">
        {ticks.map((d) => {
          const pct = points.length <= 1 ? 0 : ((d - 1) / (points.length - 1)) * 100
          const transform =
            pct <= 0 ? 'translateX(0)' : pct >= 100 ? 'translateX(-100%)' : 'translateX(-50%)'
          return (
            <span key={d} className="absolute tabular" style={{ left: `${pct}%`, transform }}>
              {d}
            </span>
          )
        })}
      </div>

      <Sheet
        open={pinnedDay != null}
        title={pinnedDay != null ? t('month.dayN', { day: pinnedDay }) : ''}
        onClose={() => setPinnedDay(null)}
      >
        {pinned && pinned.items.length > 0 ? (
          <div className="grid gap-2 pb-2">
            <div className="mb-1 flex items-baseline justify-between">
              <p className="text-sm text-muted">{t('month.dayTotal')}</p>
              <p className={`font-serif text-xl tabular ${tipClass}`}>{formatCop(pinned.amount)}</p>
            </div>
            {pinned.items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-[var(--bg)] px-3 py-3"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ background: item.color ?? stroke }}
                  />
                  <span className="truncate font-medium">{item.label}</span>
                </div>
                <span className="shrink-0 font-serif tabular">{formatCop(item.amount)}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-6 text-center text-sm text-muted">{t('month.noDayMovements')}</p>
        )}
      </Sheet>
    </div>
  )
}

function YearBars({ points }: { points: MonthPoint[] }) {
  const { t, i18n } = useTranslation()
  const [active, setActive] = useState<number | null>(null)
  const maxVal = Math.max(1, ...points.map((p) => Math.max(p.spend, p.income)))

  const monthNames = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(i18n.language, { month: 'short', timeZone: 'UTC' })
    return Array.from({ length: 12 }, (_, i) =>
      fmt.format(new Date(Date.UTC(2026, i, 15))),
    )
  }, [i18n.language])

  const tip = active != null ? points[active] : null
  const tipX = tip == null ? 50 : (tip.month - 1 + 0.5) * (100 / 12)
  const tipOnLeft = tipX >= 55

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3 text-xs text-muted">
        <div className="flex flex-wrap items-center gap-3">
          <LegendDot color="var(--teal)" label={t('movement.expense')} />
          <LegendDot color="var(--ok)" label={t('movement.income')} />
        </div>
        <span className="tabular">{formatCompact(maxVal)}</span>
      </div>

      <div className="relative" onPointerLeave={() => setActive(null)}>
        <svg
          viewBox="0 0 100 64"
          preserveAspectRatio="none"
          className="h-40 w-full"
          role="img"
          aria-label={t('month.chartYear')}
        >
          {[0.25, 0.5, 0.75].map((f) => (
            <line
              key={f}
              x1="0"
              x2="100"
              y1={4 + 50 * (1 - f)}
              y2={4 + 50 * (1 - f)}
              stroke="var(--line)"
              strokeWidth="0.35"
              vectorEffect="non-scaling-stroke"
            />
          ))}

          {points.map((p, i) => {
            const slot = 100 / 12
            const gap = 0.9
            const barW = (slot - gap) / 2
            const x0 = i * slot + gap / 2
            const spendH = (p.spend / maxVal) * 50
            const incomeH = (p.income / maxVal) * 50
            const highlighted = p.active || active === i
            return (
              <g key={p.month} onPointerDown={() => setActive(i)} onPointerEnter={() => setActive(i)}>
                <rect
                  x={x0}
                  y={54 - spendH}
                  width={barW}
                  height={Math.max(spendH, p.spend > 0 ? 0.8 : 0)}
                  rx="0.6"
                  fill="var(--teal)"
                  opacity={highlighted ? 1 : 0.45}
                />
                <rect
                  x={x0 + barW + 0.35}
                  y={54 - incomeH}
                  width={barW}
                  height={Math.max(incomeH, p.income > 0 ? 0.8 : 0)}
                  rx="0.6"
                  fill="var(--ok)"
                  opacity={highlighted ? 1 : 0.4}
                />
                <rect x={i * slot} y="0" width={slot} height="58" fill="transparent" />
              </g>
            )
          })}
        </svg>

        {tip ? (
          <div
            className="pointer-events-none absolute z-10 rounded-2xl border border-line bg-elevated px-3 py-1.5 text-center shadow-card"
            style={{
              left: `${tipX}%`,
              top: '8%',
              transform: tipOnLeft
                ? 'translate(calc(-100% - 8px), 0)'
                : 'translate(8px, 0)',
            }}
          >
            <p className="text-[11px] capitalize text-muted">{monthNames[tip.month - 1]}</p>
            <p className="font-serif text-sm tabular text-teal">{formatCop(tip.spend)}</p>
            <p className="text-[11px] tabular text-ok">{formatCop(tip.income)}</p>
          </div>
        ) : null}
      </div>

      <div className="mt-1 grid grid-cols-12 gap-0 text-center text-[9px] text-muted">
        {monthNames.map((name, i) => (
          <span key={name} className={points[i]?.active ? 'font-semibold text-teal' : ''}>
            {name.slice(0, 1).toUpperCase()}
          </span>
        ))}
      </div>
    </div>
  )
}

function LegendDot({
  color,
  label,
  dashed,
}: {
  color: string
  label: string
  dashed?: boolean
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className="inline-block h-2 w-3 rounded-full"
        style={{
          background: dashed ? 'transparent' : color,
          borderTop: dashed ? `2px dashed ${color}` : undefined,
          height: dashed ? 0 : undefined,
          width: dashed ? 12 : undefined,
        }}
      />
      {label}
    </span>
  )
}

function formatCompact(amount: number): string {
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(amount >= 10_000_000 ? 0 : 1)}M`
  if (amount >= 1_000) return `$${(amount / 1_000).toFixed(0)}k`
  return formatCop(amount)
}
