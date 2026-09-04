import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ScreenHeader } from '../components/ScreenHeader'
import { Amount, Card } from '../components/ui'
import { netWorthBreakdown, type NetWorthItem } from '../domain/balances'
import { useApp } from '../state/AppProvider'

/** Household net worth with asset and debt line items. */
export function NetWorthScreen() {
  const { t } = useTranslation()
  const { snapshot } = useApp()

  const breakdown = useMemo(
    () =>
      snapshot
        ? netWorthBreakdown(snapshot.accounts, snapshot.cards, snapshot.movements)
        : null,
    [snapshot],
  )

  if (!snapshot?.household || !breakdown) return null

  const { assets, debts, totals } = breakdown
  const liveAssets = assets.filter((i) => !i.archived || i.amount !== 0)
  const liveDebts = debts.filter((i) => !i.archived || i.amount !== 0)
  const totalSides = totals.assets + totals.debts
  const assetShare = totalSides > 0 ? (totals.assets / totalSides) * 100 : 50
  const debtShare = totalSides > 0 ? (totals.debts / totalSides) * 100 : 50

  return (
    <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8">
      <ScreenHeader title={t('netWorth.title')} fallback="/" back />

      <Card className="bg-[var(--solid)] text-[var(--solid-fg)] shadow-none">
        <p className="text-sm font-medium opacity-90">{t('dashboard.netWorth')}</p>
        <Amount value={totals.net} className="mt-1 block text-5xl" />
        <p className="mt-2 text-sm opacity-80">{t('netWorth.formula')}</p>

        <div
          className="mt-5 h-2.5 overflow-hidden rounded-full"
          style={{ background: 'color-mix(in srgb, var(--solid-fg) 18%, transparent)' }}
          aria-hidden
        >
          <div className="flex h-full w-full">
            <div
              className="h-full transition-[width] duration-500"
              style={{
                width: `${assetShare}%`,
                background: 'color-mix(in srgb, var(--ok) 85%, white)',
              }}
            />
            <div
              className="h-full transition-[width] duration-500"
              style={{
                width: `${debtShare}%`,
                background: 'color-mix(in srgb, var(--danger) 75%, white)',
              }}
            />
          </div>
        </div>

        <div
          className="mt-4 grid grid-cols-2 gap-3 border-t pt-4"
          style={{ borderColor: 'color-mix(in srgb, var(--solid-fg) 20%, transparent)' }}
        >
          <div>
            <p className="text-xs opacity-75">{t('dashboard.assets')}</p>
            <Amount value={totals.assets} className="text-lg" />
          </div>
          <div>
            <p className="text-xs opacity-75">{t('dashboard.debts')}</p>
            <Amount value={totals.debts} className="text-lg" />
          </div>
        </div>
      </Card>

      <Section
        title={t('netWorth.assetsSection')}
        total={totals.assets}
        items={liveAssets}
        emptyTitle={t('netWorth.noAssets')}
        emptyBody={t('netWorth.noAssetsHint')}
        tone="ok"
      />

      <Section
        title={t('netWorth.debtsSection')}
        total={totals.debts}
        items={liveDebts}
        emptyTitle={t('netWorth.noDebts')}
        emptyBody={t('netWorth.noDebtsHint')}
        tone="danger"
      />
    </div>
  )
}

function Section({
  title,
  total,
  items,
  emptyTitle,
  emptyBody,
  tone,
}: {
  title: string
  total: number
  items: NetWorthItem[]
  emptyTitle: string
  emptyBody: string
  tone: 'ok' | 'danger'
}) {
  const { t } = useTranslation()
  const max = items[0]?.amount ?? 0

  return (
    <section className="mt-6">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="font-semibold">{title}</h2>
        <Amount value={total} className={`text-sm tabular ${tone === 'ok' ? 'text-ok' : 'text-danger'}`} />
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
            const pct = total > 0 ? Math.round((item.amount / total) * 100) : 0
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
                      <Amount value={item.amount} className="block text-base" />
                      <p className="text-xs tabular text-muted">{pct}%</p>
                    </div>
                  </div>
                  <div
                    className="h-1.5 overflow-hidden rounded-full"
                    style={{ background: 'color-mix(in srgb, var(--line) 70%, transparent)' }}
                  >
                    <div
                      className="h-full rounded-full transition-[width] duration-300"
                      style={{
                        width: `${barPct}%`,
                        background: tone === 'ok' ? 'var(--ok)' : 'var(--danger)',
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
