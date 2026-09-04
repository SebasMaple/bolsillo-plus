import { useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { formatCop } from '../domain/money'
import { Chip } from './ui'

export type CategorySlice = {
  id: string
  name: string
  color: string
  amount: number
}

export type CategoryChartStyle = 'bars' | 'pie'
export type CategoryValueMode = 'money' | 'percent'

/** Category spend: bar list or pie, with money or share labels. */
export function CategoryBreakdown({
  categories,
  selectedId,
  onSelect,
}: {
  categories: CategorySlice[]
  selectedId?: string
  onSelect: (id: string) => void
}) {
  const { t } = useTranslation()
  const [style, setStyle] = useState<CategoryChartStyle>('bars')
  const [valueMode, setValueMode] = useState<CategoryValueMode>('money')

  const total = useMemo(
    () => categories.reduce((sum, c) => sum + c.amount, 0),
    [categories],
  )
  const catMax = categories[0]?.amount ?? 0

  if (categories.length === 0) return null

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{t('month.byCategory')}</h2>
        <div className="flex flex-wrap gap-1.5">
          <Segment
            options={[
              { id: 'bars', label: t('month.catBars'), icon: <BarsIcon /> },
              { id: 'pie', label: t('month.catPie'), icon: <PieIcon /> },
            ]}
            value={style}
            onChange={setStyle}
          />
          <Segment
            options={[
              { id: 'money', label: t('month.catMoney') },
              { id: 'percent', label: t('month.catPercent') },
            ]}
            value={valueMode}
            onChange={setValueMode}
          />
        </div>
      </div>

      {style === 'pie' ? (
        <PieView
          categories={categories}
          total={total}
          valueMode={valueMode}
          selectedId={selectedId}
          onSelect={onSelect}
        />
      ) : (
        <BarsView
          categories={categories}
          total={total}
          catMax={catMax}
          valueMode={valueMode}
          selectedId={selectedId}
          onSelect={onSelect}
        />
      )}
    </div>
  )
}

function BarsView({
  categories,
  total,
  catMax,
  valueMode,
  selectedId,
  onSelect,
}: {
  categories: CategorySlice[]
  total: number
  catMax: number
  valueMode: CategoryValueMode
  selectedId?: string
  onSelect: (id: string) => void
}) {
  return (
    <div className="grid gap-2.5">
      {categories.map((cat) => {
        const share = total > 0 ? (cat.amount / total) * 100 : 0
        const widthPct =
          valueMode === 'percent'
            ? Math.max(4, share)
            : catMax
              ? Math.max(4, (cat.amount / catMax) * 100)
              : 0
        const active = selectedId === cat.id
        return (
          <button
            key={cat.id}
            type="button"
            className="w-full text-left"
            onClick={() => onSelect(cat.id)}
          >
            <div className="mb-1 flex items-center justify-between gap-2 text-sm">
              <span
                className={`min-w-0 truncate font-medium ${active ? 'text-teal' : ''}`}
              >
                {cat.name}
              </span>
              <span className="shrink-0 font-serif tabular text-muted">
                {valueMode === 'percent'
                  ? `${share.toFixed(share >= 10 ? 0 : 1)}%`
                  : formatCop(cat.amount)}
              </span>
            </div>
            <div
              className="h-1.5 overflow-hidden rounded-full"
              style={{ background: 'color-mix(in srgb, var(--line) 70%, transparent)' }}
            >
              <div
                className="h-full rounded-full transition-[width] duration-300"
                style={{
                  width: `${widthPct}%`,
                  background: cat.color,
                  opacity: selectedId && !active ? 0.45 : 1,
                }}
              />
            </div>
          </button>
        )
      })}
    </div>
  )
}

function PieView({
  categories,
  total,
  valueMode,
  selectedId,
  onSelect,
}: {
  categories: CategorySlice[]
  total: number
  valueMode: CategoryValueMode
  selectedId?: string
  onSelect: (id: string) => void
}) {
  const { t } = useTranslation()
  const [hoverId, setHoverId] = useState<string | null>(null)
  const focusId = hoverId ?? selectedId ?? categories[0]?.id ?? null
  const focus = categories.find((c) => c.id === focusId) ?? categories[0]
  const focusShare = total > 0 && focus ? (focus.amount / total) * 100 : 0

  const slices = useMemo(() => {
    if (total <= 0) return []
    const r = 42
    const cx = 50
    const cy = 50
    let angle = -Math.PI / 2
    return categories.map((cat) => {
      const sweep = (cat.amount / total) * Math.PI * 2
      const start = angle
      const end = angle + sweep
      angle = end
      const large = sweep > Math.PI ? 1 : 0
      const x1 = cx + r * Math.cos(start)
      const y1 = cy + r * Math.sin(start)
      const x2 = cx + r * Math.cos(end)
      const y2 = cy + r * Math.sin(end)
      const mid = start + sweep / 2
      const pull = cat.id === focusId ? 2.2 : 0
      const ox = pull * Math.cos(mid)
      const oy = pull * Math.sin(mid)
      const d =
        sweep >= Math.PI * 2 - 1e-6
          ? `M ${cx + ox} ${cy + oy - r} A ${r} ${r} 0 1 1 ${cx + ox} ${cy + oy + r} A ${r} ${r} 0 1 1 ${cx + ox} ${cy + oy - r} Z`
          : `M ${cx + ox} ${cy + oy} L ${x1 + ox} ${y1 + oy} A ${r} ${r} 0 ${large} 1 ${x2 + ox} ${y2 + oy} Z`
      return { ...cat, d, share: (cat.amount / total) * 100 }
    })
  }, [categories, total, focusId])

  return (
    <div className="grid gap-4 sm:grid-cols-[minmax(0,180px)_1fr] sm:items-center">
      <div className="relative mx-auto w-full max-w-[200px]">
        <svg viewBox="0 0 100 100" className="h-auto w-full" role="img" aria-label={t('month.byCategory')}>
          {slices.map((slice) => (
            <path
              key={slice.id}
              d={slice.d}
              fill={slice.color}
              opacity={focusId && slice.id !== focusId ? 0.45 : 1}
              className="cursor-pointer transition-opacity duration-200"
              onMouseEnter={() => setHoverId(slice.id)}
              onMouseLeave={() => setHoverId(null)}
              onClick={() => onSelect(slice.id)}
            />
          ))}
          <circle cx="50" cy="50" r="24" fill="var(--bg-elevated)" />
        </svg>
        {focus ? (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            <p className="max-w-[5.5rem] truncate text-[11px] font-semibold leading-tight">
              {focus.name}
            </p>
            <p className="mt-0.5 font-serif text-sm tabular">
              {valueMode === 'percent'
                ? `${focusShare.toFixed(focusShare >= 10 ? 0 : 1)}%`
                : formatCop(focus.amount)}
            </p>
          </div>
        ) : null}
      </div>

      <div className="grid gap-1.5">
        {categories.map((cat) => {
          const share = total > 0 ? (cat.amount / total) * 100 : 0
          const active = selectedId === cat.id
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelect(cat.id)}
              onMouseEnter={() => setHoverId(cat.id)}
              onMouseLeave={() => setHoverId(null)}
              className="flex w-full items-center gap-2.5 rounded-2xl px-2 py-1.5 text-left transition"
              style={
                active || hoverId === cat.id
                  ? { background: 'color-mix(in srgb, var(--line) 55%, transparent)' }
                  : undefined
              }
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ background: cat.color }}
                aria-hidden
              />
              <span className={`min-w-0 flex-1 truncate text-sm font-medium ${active ? 'text-teal' : ''}`}>
                {cat.name}
              </span>
              <span className="shrink-0 font-serif text-sm tabular text-muted">
                {valueMode === 'percent'
                  ? `${share.toFixed(share >= 10 ? 0 : 1)}%`
                  : formatCop(cat.amount)}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Segment<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string; icon?: ReactNode }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div
      className="inline-flex rounded-full border border-line p-0.5"
      style={{ background: 'var(--bg-elevated)' }}
    >
      {options.map((opt) => (
        <Chip
          key={opt.id}
          active={value === opt.id}
          onClick={() => onChange(opt.id)}
          className="!min-h-8 !gap-1 !px-2.5 !text-xs"
        >
          {opt.icon}
          {opt.label}
        </Chip>
      ))}
    </div>
  )
}

function BarsIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden>
      <path d="M3 12V7M8 12V4M13 12V9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function PieIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden>
      <path
        d="M8 2a6 6 0 1 1-5.2 3"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path d="M8 2v6H2.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
