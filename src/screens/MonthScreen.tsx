import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMovementSheet } from '../state/movementSheet'
import { MonthChart, type DayDetail, type DayPoint } from '../components/MonthChart'
import { MovementRow } from '../components/MovementRow'
import { Amount, Button, Card, Chip, Empty, Field, Sheet } from '../components/ui'
import { formatCop } from '../domain/money'
import { movementTitle } from '../domain/movementLabel'
import {
  activeFilterCount,
  categorySpendBreakdown,
  cumulative,
  dailySeries,
  emptyMonthFilters,
  filterMonthMovements,
  matchesMonthFilters,
  monthBounds,
  percentDelta,
  previousMonthKey,
  sumByType,
  yearAverage,
  yearMonthlyTotals,
  yearOf,
  type MonthCompareMode,
  type MonthFilters,
  type MonthTypeFilter,
} from '../domain/monthAnalytics'
import { addMonths, monthKey, zonedYmd } from '../domain/periods'
import { sortByName } from '../domain/sort'
import type { Movement } from '../domain/types'
import { useApp } from '../state/AppProvider'

// Timeline + analytics for one month: compare chart, chip filters, voidable list.
export function MonthScreen() {
  const { t, i18n } = useTranslation()
  const { snapshot } = useApp()
  const { openEdit } = useMovementSheet()
  const [month, setMonth] = useState(monthKey(zonedYmd()))
  const [filters, setFilters] = useState<MonthFilters>(emptyMonthFilters)
  const [compare, setCompare] = useState<MonthCompareMode>('lastMonth')
  const [filtersOpen, setFiltersOpen] = useState(false)

  const lastMonth = previousMonthKey(month)
  const year = yearOf(month)
  const monthIdx = Number(month.slice(5, 7))

  const rows = useMemo(() => {
    if (!snapshot) return []
    return filterMonthMovements(snapshot.movements, month, filters)
  }, [snapshot, month, filters])

  const analytics = useMemo(() => {
    if (!snapshot) {
      return {
        spend: 0,
        income: 0,
        baseSpend: 0,
        baseIncome: 0,
        seriesType: 'expense' as const,
        daily: [] as DayPoint[],
        yearly: [] as { month: number; spend: number; income: number; active: boolean }[],
        categories: [] as { id: string; name: string; color: string; amount: number }[],
        dayDetails: {} as Record<number, DayDetail>,
      }
    }

    const liveCurrent = rows.filter((m) => !m.voidedAt)
    const spend = sumByType(liveCurrent, 'expense')
    const income = sumByType(liveCurrent, 'income')

    const prevRows = snapshot.movements.filter(
      (m) => m.occurredOn.startsWith(lastMonth) && matchesMonthFilters(m, filters),
    )
    const prevSpend = sumByType(prevRows, 'expense')
    const prevIncome = sumByType(prevRows, 'income')

    const yearTotals = yearMonthlyTotals(snapshot.movements, year, filters)
    const avgSpend = yearAverage(yearTotals.spend, monthIdx)
    const avgIncome = yearAverage(yearTotals.income, monthIdx)

    const seriesType = filters.type === 'income' ? 'income' : 'expense'
    const curRaw = dailySeries(liveCurrent, month, seriesType)
    const prevRaw = dailySeries(prevRows, lastMonth, seriesType)
    const curDaily = cumulative(curRaw)
    const prevDailyRaw = cumulative(prevRaw)
    const { lastDay } = monthBounds(month)
    const prevLast = monthBounds(lastMonth).lastDay
    const daily: DayPoint[] = Array.from({ length: lastDay }, (_, i) => ({
      day: i + 1,
      current: curDaily[i] ?? 0,
      dayAmount: curRaw[i] ?? 0,
      // Align by day-of-month; clamp compare series to previous month length.
      compare: prevDailyRaw[Math.min(i, prevLast - 1)] ?? 0,
      compareDay: prevRaw[Math.min(i, prevLast - 1)] ?? 0,
    }))

    const yearly = yearTotals.spend.map((spendVal, i) => ({
      month: i + 1,
      spend: spendVal,
      income: yearTotals.income[i] ?? 0,
      active: i + 1 === monthIdx,
    }))

    const categories = categorySpendBreakdown(
      liveCurrent,
      snapshot.categories.map((c) => ({ id: c.id, name: c.name, color: c.color })),
    ).slice(0, 5)

    const dayDetails: Record<number, DayDetail> = {}
    for (const m of liveCurrent) {
      if (m.type !== seriesType) continue
      const day = Number(m.occurredOn.slice(8, 10))
      if (!dayDetails[day]) dayDetails[day] = { amount: 0, items: [] }
      const category = snapshot.categories.find((c) => c.id === m.categoryId)
      const account = snapshot.accounts.find((a) => a.id === m.accountId)
      const label = movementTitle(m, {
        category: category?.name,
        account: account?.name,
        typeLabel: m.type,
      })
      dayDetails[day].amount += m.amount
      dayDetails[day].items.push({
        id: m.id,
        label,
        amount: m.amount,
        color: category?.color,
      })
    }
    for (const detail of Object.values(dayDetails)) {
      detail.items.sort((a, b) => b.amount - a.amount)
    }

    return {
      spend,
      income,
      seriesType,
      baseSpend: compare === 'lastMonth' ? prevSpend : avgSpend,
      baseIncome: compare === 'lastMonth' ? prevIncome : avgIncome,
      daily,
      yearly,
      categories,
      dayDetails,
    }
  }, [snapshot, rows, month, lastMonth, year, monthIdx, filters, compare])

  if (!snapshot?.household) return null

  const filtered = activeFilterCount(filters) > 0
  const label = new Intl.DateTimeFormat(i18n.language, {
    month: 'long',
    year: 'numeric',
    timeZone: snapshot.household.timezone,
  }).format(new Date(`${month}-02T12:00:00Z`))

  const shortMonth = new Intl.DateTimeFormat(i18n.language, {
    month: 'short',
    timeZone: snapshot.household.timezone,
  }).format(new Date(`${month}-02T12:00:00Z`))

  const shortLast = new Intl.DateTimeFormat(i18n.language, {
    month: 'short',
    timeZone: snapshot.household.timezone,
  }).format(new Date(`${lastMonth}-02T12:00:00Z`))

  const spendDelta = percentDelta(analytics.spend, analytics.baseSpend)
  const incomeDelta = percentDelta(analytics.income, analytics.baseIncome)
  const filterN = activeFilterCount(filters)
  const catMax = analytics.categories[0]?.amount ?? 0

  const dayGroups = useMemo(() => {
    const map = new Map<string, Movement[]>()
    for (const m of rows) {
      const list = map.get(m.occurredOn) ?? []
      list.push(m)
      map.set(m.occurredOn, list)
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  }, [rows])

  const activeChips: { key: keyof MonthFilters; label: string }[] = []
  if (filters.accountId) {
    const name = snapshot.accounts.find((a) => a.id === filters.accountId)?.name
    if (name) activeChips.push({ key: 'accountId', label: name })
  }
  if (filters.cardId) {
    const name = snapshot.cards.find((c) => c.id === filters.cardId)?.name
    if (name) activeChips.push({ key: 'cardId', label: name })
  }
  if (filters.pocketId) {
    const name = snapshot.pockets.find((p) => p.id === filters.pocketId)?.name
    if (name) activeChips.push({ key: 'pocketId', label: name })
  }
  if (filters.categoryId) {
    const name = snapshot.categories.find((c) => c.id === filters.categoryId)?.name
    if (name) activeChips.push({ key: 'categoryId', label: name })
  }
  if (filters.who) {
    const name = snapshot.memberships.find((m) => m.userId === filters.who)?.displayName
    if (name) activeChips.push({ key: 'who', label: name })
  }

  function clearOne(key: keyof MonthFilters) {
    setFilters((f) => {
      if (key === 'type') return { ...f, type: 'all' }
      return { ...f, [key]: '' }
    })
  }

  return (
    <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8">
      <div className="mb-4 flex items-center justify-between">
        <button
          type="button"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-elevated text-lg text-ink"
          aria-label={t('month.prev')}
          onClick={() => setMonth(addMonths(month, -1))}
        >
          ‹
        </button>
        <h1 className="font-serif text-2xl capitalize">{label}</h1>
        <button
          type="button"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-elevated text-lg text-ink"
          aria-label={t('month.next')}
          onClick={() => setMonth(addMonths(month, 1))}
        >
          ›
        </button>
      </div>

      {/* Compare mode */}
      <div className="mb-3 flex gap-2">
        <Chip active={compare === 'lastMonth'} onClick={() => setCompare('lastMonth')} className="flex-1">
          {t('month.compareLast')}
        </Chip>
        <Chip active={compare === 'year'} onClick={() => setCompare('year')} className="flex-1">
          {t('month.compareYear')}
        </Chip>
      </div>

      {/* Summary */}
      <div className="mb-3 grid grid-cols-2 gap-3">
        <SummaryStat
          label={t('dashboard.monthSpend')}
          value={analytics.spend}
          delta={spendDelta}
          compareHint={
            compare === 'lastMonth' ? t('month.vsLastShort') : t('month.vsYearAvg')
          }
          tone="danger"
        />
        <SummaryStat
          label={t('dashboard.monthIncome')}
          value={analytics.income}
          delta={incomeDelta}
          compareHint={
            compare === 'lastMonth' ? t('month.vsLastShort') : t('month.vsYearAvg')
          }
          tone="ok"
          invertDelta
        />
      </div>

      {/* Chart */}
      <Card className="mb-3">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h2 className="font-semibold">
            {compare === 'lastMonth'
              ? analytics.seriesType === 'income'
                ? t('month.chartDailyIncome')
                : t('month.chartDaily')
              : t('month.chartYear')}
          </h2>
          <p className="text-xs text-muted">
            {compare === 'lastMonth' ? t('month.cumulativeSpend') : String(year)}
          </p>
        </div>
        <MonthChart
          mode={compare}
          daily={analytics.daily}
          yearly={analytics.yearly}
          monthLabel={shortMonth}
          compareLabel={shortLast}
          accent={analytics.seriesType === 'income' ? 'ok' : 'teal'}
          dayDetails={analytics.dayDetails}
        />
      </Card>

      {/* Category breakdown */}
      {analytics.categories.length > 0 ? (
        <Card className="mb-3">
          <h2 className="mb-3 font-semibold">{t('month.byCategory')}</h2>
          <div className="grid gap-2.5">
            {analytics.categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className="w-full text-left"
                onClick={() =>
                  setFilters((f) => ({
                    ...f,
                    categoryId: f.categoryId === cat.id ? '' : cat.id,
                  }))
                }
              >
                <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                  <span className="min-w-0 truncate font-medium">{cat.name}</span>
                  <span className="shrink-0 font-serif tabular text-muted">{formatCop(cat.amount)}</span>
                </div>
                <div
                  className="h-1.5 overflow-hidden rounded-full"
                  style={{ background: 'color-mix(in srgb, var(--line) 70%, transparent)' }}
                >
                  <div
                    className="h-full rounded-full transition-[width] duration-300"
                    style={{
                      width: `${catMax ? Math.max(4, (cat.amount / catMax) * 100) : 0}%`,
                      background: cat.color,
                    }}
                  />
                </div>
              </button>
            ))}
          </div>
        </Card>
      ) : null}

      {/* Filters */}
      <div className="mb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFiltersOpen(true)}
            className="inline-flex min-h-touch shrink-0 items-center gap-2 rounded-full border border-line bg-elevated px-4 text-sm font-semibold"
            style={
              filterN > 0
                ? {
                    background: 'color-mix(in srgb, var(--teal) 14%, var(--bg-elevated))',
                    borderColor: 'color-mix(in srgb, var(--teal) 40%, var(--line))',
                    color: 'var(--teal)',
                  }
                : undefined
            }
          >
            <FilterIcon />
            {t('month.filters')}
            {filterN > 0 ? (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-teal px-1.5 text-[11px] font-bold text-[var(--bg)]">
                {filterN}
              </span>
            ) : null}
          </button>

          <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto no-scrollbar">
            {(['all', 'expense', 'income'] as MonthTypeFilter[]).map((type) => (
              <Chip
                key={type}
                active={filters.type === type}
                onClick={() => setFilters((f) => ({ ...f, type }))}
                className="shrink-0"
              >
                {type === 'all'
                  ? t('month.all')
                  : type === 'expense'
                    ? t('movement.expense')
                    : t('movement.income')}
              </Chip>
            ))}
          </div>
        </div>

        {activeChips.length > 0 ? (
          <div className="mt-2 flex gap-2 overflow-x-auto no-scrollbar">
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => clearOne(chip.key)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold"
                style={{
                  background: 'color-mix(in srgb, var(--teal) 12%, var(--bg-elevated))',
                  borderColor: 'color-mix(in srgb, var(--teal) 35%, var(--line))',
                  color: 'var(--teal)',
                }}
              >
                {chip.label}
                <span aria-hidden>×</span>
              </button>
            ))}
            <button
              type="button"
              className="shrink-0 px-2 text-xs font-semibold text-muted"
              onClick={() => setFilters(emptyMonthFilters())}
            >
              {t('month.clearFilters')}
            </button>
          </div>
        ) : null}
      </div>

      {/* Movements */}
      <div className="mb-3 flex items-center gap-2.5">
        <h2 className="font-semibold">{t('month.movements')}</h2>
        {rows.length > 0 ? (
          <span
            className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold tabular"
            style={{
              color: 'var(--teal)',
              background: 'color-mix(in srgb, var(--teal) 12%, var(--bg-elevated))',
            }}
          >
            {t('month.movementCount', { count: rows.length })}
          </span>
        ) : null}
      </div>

      {rows.length === 0 ? (
        <Empty
          illustration="month"
          title={t(filtered ? 'month.emptyFiltered' : 'month.empty')}
          body={t(filtered ? 'month.emptyFilteredHint' : 'month.emptyHint')}
        />
      ) : (
        <div className="grid gap-5">
          {dayGroups.map(([day, movements]) => {
            const dayLabel = new Intl.DateTimeFormat(i18n.language, {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              timeZone: snapshot.household.timezone,
            }).format(new Date(`${day}T12:00:00Z`))
            return (
              <section key={day}>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
                  {dayLabel}
                </h3>
                <div className="grid gap-2">
                  {movements.map((movement) => {
                    const whoName = snapshot.memberships.find((m) => m.userId === movement.createdBy)
                      ?.displayName
                    return (
                      <MovementRow
                        key={movement.id}
                        movement={movement}
                        snapshot={snapshot}
                        showDate={false}
                        whoName={whoName}
                        onClick={() => openEdit(movement)}
                      />
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
      )}

      <FilterSheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        filters={filters}
        onChange={setFilters}
        accounts={snapshot.accounts.filter((a) => !a.archivedAt).map((a) => [a.id, a.name])}
        cards={snapshot.cards.filter((c) => !c.archivedAt).map((c) => [c.id, c.name])}
        pockets={snapshot.pockets.filter((p) => !p.archivedAt).map((p) => [p.id, p.name])}
        categories={sortByName(snapshot.categories.filter((c) => !c.archivedAt)).map((c) => [
          c.id,
          c.name,
        ])}
        who={snapshot.memberships.map((m) => [m.userId, m.displayName])}
      />
    </div>
  )
}

function SummaryStat({
  label,
  value,
  delta,
  compareHint,
  tone,
  invertDelta,
}: {
  label: string
  value: number
  delta: number | null
  compareHint: string
  tone: 'danger' | 'ok'
  invertDelta?: boolean
}) {
  const better =
    delta == null ? null : invertDelta ? delta >= 0 : delta <= 0
  return (
    <Card>
      <p className="text-xs text-muted">{label}</p>
      <Amount
        value={value}
        className={`mt-0.5 block text-2xl ${tone === 'ok' ? 'text-ok' : ''}`}
      />
      {delta != null ? (
        <p
          className={`mt-1 text-xs font-medium ${
            better ? 'text-ok' : 'text-danger'
          }`}
        >
          {delta > 0 ? '+' : ''}
          {delta}% {compareHint}
        </p>
      ) : (
        <p className="mt-1 text-xs text-muted">{compareHint}</p>
      )}
    </Card>
  )
}

function FilterSheet({
  open,
  onClose,
  filters,
  onChange,
  accounts,
  cards,
  pockets,
  categories,
  who,
}: {
  open: boolean
  onClose: () => void
  filters: MonthFilters
  onChange: (f: MonthFilters) => void
  accounts: [string, string][]
  cards: [string, string][]
  pockets: [string, string][]
  categories: [string, string][]
  who: [string, string][]
}) {
  const { t } = useTranslation()

  function setField<K extends keyof MonthFilters>(key: K, value: MonthFilters[K]) {
    onChange({ ...filters, [key]: value })
  }

  return (
    <Sheet open={open} title={t('month.filters')} onClose={onClose}>
      <div className="grid gap-5 pb-2">
        <ChipRow
          label={t('movement.account')}
          value={filters.accountId}
          options={accounts}
          onChange={(v) => setField('accountId', v)}
        />
        <ChipRow
          label={t('movement.card')}
          value={filters.cardId}
          options={cards}
          onChange={(v) => setField('cardId', v)}
        />
        <ChipRow
          label={t('movement.pocketLabel')}
          value={filters.pocketId}
          options={pockets}
          onChange={(v) => setField('pocketId', v)}
        />
        <ChipRow
          label={t('movement.category')}
          value={filters.categoryId}
          options={categories}
          onChange={(v) => setField('categoryId', v)}
        />
        <ChipRow
          label={t('month.who')}
          value={filters.who}
          options={who}
          onChange={(v) => setField('who', v)}
        />

        <div className="grid grid-cols-2 gap-2 pt-1">
          <Button
            variant="ghost"
            onClick={() => {
              onChange(emptyMonthFilters())
            }}
          >
            {t('month.clearFilters')}
          </Button>
          <Button variant="primary" onClick={onClose}>
            {t('common.ok')}
          </Button>
        </div>
      </div>
    </Sheet>
  )
}

function ChipRow({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: [string, string][]
  onChange: (v: string) => void
}) {
  const { t } = useTranslation()
  if (options.length === 0) return null
  return (
    <Field label={label}>
      <div className="flex flex-wrap gap-2">
        <Chip active={!value} onClick={() => onChange('')}>
          {t('month.all')}
        </Chip>
        {options.map(([id, name]) => (
          <Chip key={id} active={value === id} onClick={() => onChange(id)}>
            {name}
          </Chip>
        ))}
      </div>
    </Field>
  )
}

function FilterIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden>
      <path
        d="M4 6h16M7 12h10M10 18h4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}
