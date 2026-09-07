import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  CompositionBar,
  NetWorthMetrics,
  formatShare,
} from '../components/NetWorthHero'
import { ScreenHeader } from '../components/ScreenHeader'
import { ViewScopeControl } from '../components/ViewScopeControl'
import { Amount, Card } from '../components/ui'
import { netWorthBreakdown, type NetWorthItem } from '../domain/balances'
import { casualNameOf } from '../domain/memberName'
import { formatCop } from '../domain/money'
import { filterAccounts, filterCards } from '../domain/viewScope'
import { useResolvedViewScope } from '../lib/viewScope'
import { useApp } from '../state/AppProvider'

type ValueMode = 'money' | 'percent'

/** Household net worth with asset/debt breakdown and composition insights. */
export function NetWorthScreen() {
  const { t } = useTranslation()
  const { snapshot, user } = useApp()
  const [valueMode, setValueMode] = useState<ValueMode>('money')
  const { scope } = useResolvedViewScope()

  const breakdown = useMemo(() => {
    if (!snapshot) return null
    const accounts = filterAccounts(snapshot.accounts, scope)
    const cards = filterCards(snapshot.cards, scope)
    return netWorthBreakdown(accounts, cards, snapshot.movements)
  }, [snapshot, scope])

  if (!snapshot?.household || !breakdown) return null

  const { assets, debts, totals } = breakdown
  const liveAssets = assets.filter((i) => !i.archived || i.amount !== 0)
  const liveDebts = debts.filter((i) => !i.archived || i.amount !== 0)

  const debtLoad =
    totals.assets > 0 ? (totals.debts / totals.assets) * 100 : totals.debts > 0 ? 100 : 0
  const coverage =
    totals.debts > 0 ? totals.assets / totals.debts : totals.assets > 0 ? null : 0

  const viewedMember =
    scope.mode === 'person'
      ? snapshot.memberships.find((m) => m.userId === scope.userId)
      : null
  const netWorthLabel =
    scope.mode === 'household'
      ? t('dashboard.netWorth')
      : scope.userId === user?.id
        ? t('dashboard.netWorthMine')
        : t('dashboard.netWorthOf', {
            name: casualNameOf(viewedMember, viewedMember?.displayName ?? ''),
          })

  return (
    <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8">
      <ScreenHeader
        title={t('netWorth.title')}
        fallback="/"
        back
        action={<ViewScopeControl className="lg:hidden" />}
      />

      <Card tone="solid">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium opacity-90">{netWorthLabel}</p>
            <Amount value={totals.net} className="mt-1 block text-5xl leading-none" />
          </div>
          <div
            className="inline-flex shrink-0 rounded-full p-0.5"
            style={{ background: 'color-mix(in srgb, var(--solid-fg) 16%, transparent)' }}
          >
            <ModeChip
              active={valueMode === 'money'}
              onClick={() => setValueMode('money')}
              label={t('netWorth.modeMoney')}
            />
            <ModeChip
              active={valueMode === 'percent'}
              onClick={() => setValueMode('percent')}
              label={t('netWorth.modePercent')}
            />
          </div>
        </div>
        <p className="mt-2 text-sm opacity-75">{t('netWorth.formula')}</p>

        <div className="mt-5">
          <CompositionBar assets={totals.assets} debts={totals.debts} />
        </div>

        <div
          className="mt-4 border-t pt-4"
          style={{ borderColor: 'color-mix(in srgb, var(--solid-fg) 20%, transparent)' }}
        >
          <NetWorthMetrics
            assets={totals.assets}
            debts={totals.debts}
            valueMode={valueMode}
          />
        </div>
      </Card>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <InsightCard
          label={t('netWorth.debtLoad')}
          value={formatShare(debtLoad)}
          hint={t('netWorth.debtLoadHint')}
        />
        <InsightCard
          label={t('netWorth.coverage')}
          value={
            coverage == null
              ? t('netWorth.coverageNone')
              : coverage >= 100
                ? '100×+'
                : `${coverage >= 10 ? Math.round(coverage) : coverage.toFixed(1)}×`
          }
          hint={t('netWorth.coverageHint')}
        />
      </div>

      <Section
        title={t('netWorth.assetsSection')}
        total={totals.assets}
        items={liveAssets}
        emptyTitle={t('netWorth.noAssets')}
        emptyBody={t('netWorth.noAssetsHint')}
        tone="ok"
        valueMode={valueMode}
      />

      <Section
        title={t('netWorth.debtsSection')}
        total={totals.debts}
        items={liveDebts}
        emptyTitle={t('netWorth.noDebts')}
        emptyBody={t('netWorth.noDebtsHint')}
        tone="danger"
        valueMode={valueMode}
      />
    </div>
  )
}

function InsightCard({
  label,
  value,
  hint,
}: {
  label: string
  value: string
  hint: string
}) {
  return (
    <Card className="h-full">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 font-serif text-2xl tabular leading-none">{value}</p>
      <p className="mt-2 text-xs leading-snug text-muted">{hint}</p>
    </Card>
  )
}

function ModeChip({
  active,
  onClick,
  label,
}: {
  active: boolean
  onClick: () => void
  label: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-8 min-w-8 rounded-full px-2.5 text-xs font-bold transition"
      style={
        active
          ? {
              background: 'var(--solid-fg)',
              color: 'var(--solid)',
            }
          : { color: 'inherit', opacity: 0.7 }
      }
    >
      {label}
    </button>
  )
}

function Section({
  title,
  total,
  items,
  emptyTitle,
  emptyBody,
  tone,
  valueMode,
}: {
  title: string
  total: number
  items: NetWorthItem[]
  emptyTitle: string
  emptyBody: string
  tone: 'ok' | 'danger'
  valueMode: ValueMode
}) {
  const { t } = useTranslation()
  const max = items[0]?.amount ?? 0
  const barColor = tone === 'ok' ? 'var(--ok)' : 'var(--danger)'

  return (
    <section className="mt-6">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="font-semibold">{title}</h2>
        {valueMode === 'percent' ? (
          <span className={`text-sm tabular ${tone === 'ok' ? 'text-ok' : 'text-danger'}`}>
            100%
          </span>
        ) : (
          <Amount
            value={total}
            className={`text-sm tabular ${tone === 'ok' ? 'text-ok' : 'text-danger'}`}
          />
        )}
      </div>

      {items.length === 0 ? (
        <Card>
          <p className="font-medium">{emptyTitle}</p>
          <p className="mt-1 text-sm text-muted">{emptyBody}</p>
        </Card>
      ) : (
        <div className="grid gap-2">
          {items.map((item) => {
            const href =
              item.kind === 'card' ? `/cards/${item.id}` : `/accounts/${item.id}`
            const subtypeLabel =
              item.kind === 'card'
                ? t('accounts.credit')
                : t(`accounts.types.${item.subtype}`)
            const pct = total > 0 ? (item.amount / total) * 100 : 0
            const barPct = max > 0 ? Math.max(4, (item.amount / max) * 100) : 0

            return (
              <Link key={`${item.kind}-${item.id}`} to={href} className="block">
                <Card className="transition active:scale-[0.98]">
                  <div className="mb-1.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">
                        {item.name}
                        {item.archived ? (
                          <span className="ml-1.5 text-xs font-medium text-muted">
                            {t('netWorth.archived')}
                          </span>
                        ) : null}
                      </p>
                      <p className="text-xs text-muted">{subtypeLabel}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-serif text-base tabular">
                        {valueMode === 'percent'
                          ? formatShare(pct)
                          : formatCop(item.amount)}
                      </p>
                      {valueMode === 'money' ? (
                        <p className="text-xs tabular text-muted">{formatShare(pct)}</p>
                      ) : (
                        <p className="text-xs tabular text-muted">{formatCop(item.amount)}</p>
                      )}
                    </div>
                  </div>
                  <div
                    className="h-1.5 overflow-hidden rounded-full"
                    style={{ background: 'color-mix(in srgb, var(--line) 70%, transparent)' }}
                  >
                    <div
                      className="h-full rounded-full transition-[width] duration-300"
                      style={{
                        width: `${valueMode === 'percent' ? Math.max(4, pct) : barPct}%`,
                        background: barColor,
                      }}
                    />
                  </div>
                </Card>
              </Link>
            )
          })}
        </div>
      )}
    </section>
  )
}
