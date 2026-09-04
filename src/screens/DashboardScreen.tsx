import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Amount, Card, Empty } from '../components/ui'
import { BankMark, CardBrandMark } from '../components/BrandMark'
import { CategoryIcon } from '../components/CategoryIcon'
import {
  creditCardBalance,
  monthIncome,
  monthSpend,
  netWorth,
  pocketBalance,
} from '../domain/balances'
import { styleForCategory } from '../domain/categoryMeta'
import { cardUsageForMonth } from '../domain/cardUsage'
import { casualNameOf } from '../domain/memberName'
import { addMonths, monthKey, zonedYmd } from '../domain/periods'
import { formatCop, formatLastFour } from '../domain/money'
import { useApp } from '../state/AppProvider'

// Picks a friendlier greeting based on the current local time.
function greetingKey(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'dashboard.greetingMorning'
  if (hour < 18) return 'dashboard.greetingAfternoon'
  return 'dashboard.greetingEvening'
}

const movementTypeLabel: Record<string, string> = {
  expense: 'movement.expense',
  income: 'movement.income',
  transfer: 'movement.transfer',
  pocket_allocate: 'movement.pocket',
}

// Main household summary: worth, month stats, cards, pockets, and recent movements.
export function DashboardScreen() {
  const { t } = useTranslation()
  const { snapshot, user } = useApp()
  const today = zonedYmd()
  const thisMonth = monthKey(today)
  const lastMonth = addMonths(thisMonth, -1)

  const me = snapshot?.memberships.find((m) => m.userId === user?.id)
  const worth = useMemo(
    () =>
      snapshot
        ? netWorth(snapshot.accounts, snapshot.cards, snapshot.movements)
        : { assets: 0, debts: 0, net: 0 },
    [snapshot],
  )
  const spent = snapshot ? monthSpend(snapshot.movements, thisMonth) : 0
  const income = snapshot ? monthIncome(snapshot.movements, thisMonth) : 0
  const spentLast = snapshot ? monthSpend(snapshot.movements, lastMonth) : 0
  const delta = spentLast === 0 ? null : Math.round(((spent - spentLast) / spentLast) * 100)
  const recent = (snapshot?.movements ?? [])
    .filter((m) => !m.voidedAt)
    .sort((a, b) => b.occurredOn.localeCompare(a.occurredOn) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6)

  const liveCards = snapshot?.cards.filter((c) => !c.archivedAt) ?? []
  const livePockets = snapshot?.pockets.filter((p) => !p.archivedAt) ?? []

  if (!snapshot?.household) return null

  return (
    <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8">
      <p className="text-sm text-muted">
        {t(greetingKey(), { name: casualNameOf(me, '—') })}
      </p>
      <p className="mt-1 font-serif text-2xl leading-tight">{snapshot.household.name}</p>

      <Card className="mt-4 bg-teal text-[var(--bg)] shadow-none">
        <p className="text-sm font-medium opacity-90">{t('dashboard.netWorth')}</p>
        <Amount value={worth.net} className="mt-1 block text-5xl" />
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/20 pt-4">
          <div>
            <p className="text-xs opacity-75">{t('dashboard.assets')}</p>
            <Amount value={worth.assets} className="text-lg" />
          </div>
          <div>
            <p className="text-xs opacity-75">{t('dashboard.debts')}</p>
            <Amount value={worth.debts} className="text-lg" />
          </div>
        </div>
      </Card>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <Link to="/month">
          <Card className="h-full transition active:scale-[0.98]">
            <p className="text-xs text-muted">{t('dashboard.monthSpend')}</p>
            <Amount value={spent} className="text-2xl" />
            {delta != null ? (
              <p className={`mt-1 text-xs font-medium ${delta > 0 ? 'text-danger' : 'text-ok'}`}>
                {delta > 0 ? '+' : ''}
                {delta}% {t('dashboard.vsLast')}
              </p>
            ) : (
              <p className="mt-1 text-xs text-muted">{t('dashboard.vsLast')}</p>
            )}
          </Card>
        </Link>
        <Link to="/month">
          <Card className="h-full transition active:scale-[0.98]">
            <p className="text-xs text-muted">{t('dashboard.monthIncome')}</p>
            <Amount value={income} className="text-2xl text-ok" />
            <p className="mt-1 text-xs text-muted">{t('dashboard.thisMonth')}</p>
          </Card>
        </Link>
      </div>

      {liveCards.length > 0 ? (
        <>
          <div className="mb-2 mt-6 flex items-center justify-between">
            <h2 className="font-semibold">{t('dashboard.cards')}</h2>
            <Link to="/accounts" className="text-sm text-teal">
              {t('dashboard.seeAll')}
            </Link>
          </div>
          <div className="grid gap-2 lg:grid-cols-2">
            {liveCards.map((card) => {
              const usage = cardUsageForMonth(card, snapshot.movements, today)
              const debt =
                card.kind === 'credit' ? creditCardBalance(card, snapshot.movements) : null
              return (
                <Card key={card.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="flex shrink-0 items-center gap-1">
                        <BankMark bank={card.bank} />
                        {card.kind === 'credit' ? <CardBrandMark brand={card.brand} /> : null}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold">{card.name}</p>
                        <p className="text-sm text-muted">
                          {card.bank}
                          {formatLastFour(card.lastFour) ? ` · ${formatLastFour(card.lastFour)}` : ''}
                        </p>
                      </div>
                    </div>
                    {debt != null ? <Amount value={debt} className="shrink-0 text-lg" /> : null}
                  </div>
                  {usage.required > 0 ? (
                    <p
                      className={`mt-2 text-sm font-medium ${
                        usage.status === 'ok'
                          ? 'text-ok'
                          : usage.status === 'risk' || usage.status === 'missed'
                            ? 'text-danger'
                            : 'text-warn'
                      }`}
                    >
                      {t(`accounts.status.${usage.status}`)} ·{' '}
                      {t('accounts.usage', { uses: usage.uses, required: usage.required })}
                    </p>
                  ) : null}
                </Card>
              )
            })}
          </div>
        </>
      ) : null}

      {livePockets.length > 0 ? (
        <>
          <div className="mb-2 mt-6 flex items-center justify-between">
            <h2 className="font-semibold">{t('dashboard.pockets')}</h2>
            <Link to="/pockets" className="text-sm text-teal">
              {t('dashboard.seeAll')}
            </Link>
          </div>
          <div className="flex gap-2 overflow-x-auto no-scrollbar lg:grid lg:grid-cols-3 lg:overflow-visible">
            {livePockets.map((pocket) => (
              <div
                key={pocket.id}
                className="min-w-[160px] shrink-0 rounded-3xl bg-elevated p-4 lg:min-w-0"
                style={{ boxShadow: `inset 0 0 0 2px ${pocket.color}` }}
              >
                <p className="text-sm font-semibold">{pocket.name}</p>
                <Amount value={pocketBalance(pocket.id, snapshot.movements)} className="text-xl" />
              </div>
            ))}
          </div>
        </>
      ) : null}

      <h2 className="mb-2 mt-6 font-semibold">{t('dashboard.recent')}</h2>
      {recent.length === 0 ? (
        <Empty title={t('dashboard.empty')} body={t('dashboard.emptyHint')} />
      ) : (
        <div className="grid gap-2">
          {recent.map((movement) => {
            const category = snapshot.categories.find((c) => c.id === movement.categoryId)
            const account = snapshot.accounts.find((a) => a.id === movement.accountId)
            const label =
              category?.name ??
              account?.name ??
              t(movementTypeLabel[movement.type] ?? movement.type)
            const isIncome = movement.type === 'income'
            const isExpense = movement.type === 'expense'
            return (
              <Card key={movement.id} className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  {category ? (
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white"
                      style={{ background: styleForCategory(category).color }}
                    >
                      <CategoryIcon name={styleForCategory(category).icon} size={16} />
                    </span>
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{label}</p>
                    <p className="truncate text-sm text-muted">
                      {movement.occurredOn}
                      {movement.description ? ` · ${movement.description}` : ''}
                    </p>
                  </div>
                </div>
                <span
                  className={`shrink-0 font-serif tabular ${
                    isIncome ? 'text-ok' : isExpense ? 'text-ink' : 'text-muted'
                  }`}
                >
                  {isIncome ? '+' : isExpense ? '−' : ''}
                  {formatCop(movement.amount)}
                </span>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
