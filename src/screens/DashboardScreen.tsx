import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useMovementSheet } from '../state/movementSheet'
import { Amount, Card, Empty } from '../components/ui'
import { CardListRow } from '../components/CardFace'
import { DetailChevron } from '../components/DetailChevron'
import { MovementDayGroups } from '../components/MovementDayGroups'
import { MovementRow } from '../components/MovementRow'
import { HideValuesButton } from '../components/HideValuesButton'
import { ViewScopeControl } from '../components/ViewScopeControl'
import {
  creditCardBalance,
  monthIncome,
  monthSpend,
  netWorth,
  pocketBalance,
} from '../domain/balances'
import { cardUsageForMonth } from '../domain/cardUsage'
import { casualNameOf } from '../domain/memberName'
import { addMonths, monthKey, zonedYmd } from '../domain/periods'
import {
  filterAccounts,
  filterCards,
  filterMovementsForScope,
  filterProperties,
} from '../domain/viewScope'
import { getIncludePropertyInNetWorth } from '../lib/includeProperty'
import { useResolvedViewScope } from '../lib/viewScope'
import { useApp } from '../state/AppProvider'

// Picks a friendlier greeting based on the current local time.
function greetingKey(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'dashboard.greetingMorning'
  if (hour < 18) return 'dashboard.greetingAfternoon'
  return 'dashboard.greetingEvening'
}

// Main household summary: worth, month stats, cards, pockets, and recent movements.
export function DashboardScreen() {
  const { t } = useTranslation()
  const { snapshot, user, hideValues } = useApp()
  const { openEdit } = useMovementSheet()
  const { scope } = useResolvedViewScope()
  const today = zonedYmd()
  const thisMonth = monthKey(today)
  const lastMonth = addMonths(thisMonth, -1)

  const me = snapshot?.memberships.find((m) => m.userId === user?.id)

  const scopedAccounts = useMemo(
    () => (snapshot ? filterAccounts(snapshot.accounts, scope) : []),
    [snapshot, scope],
  )
  const scopedCards = useMemo(
    () => (snapshot ? filterCards(snapshot.cards, scope) : []),
    [snapshot, scope],
  )
  const scopedMovements = useMemo(
    () =>
      snapshot
        ? filterMovementsForScope(
            snapshot.movements,
            snapshot.accounts,
            snapshot.cards,
            scope,
          )
        : [],
    [snapshot, scope],
  )

  const worth = useMemo(() => {
    if (!snapshot) return { assets: 0, debts: 0, net: 0 }
    const properties = filterProperties(snapshot.properties, scope)
    return netWorth(
      scopedAccounts,
      scopedCards,
      snapshot.movements,
      properties,
      getIncludePropertyInNetWorth(),
    )
  }, [snapshot, scopedAccounts, scopedCards, scope])
  const spent = monthSpend(scopedMovements, thisMonth)
  const income = monthIncome(scopedMovements, thisMonth)
  const spentLast = monthSpend(scopedMovements, lastMonth)
  const delta = spentLast === 0 ? null : Math.round(((spent - spentLast) / spentLast) * 100)
  const liveMovements = scopedMovements
    .filter((m) => !m.voidedAt)
    .sort((a, b) => b.occurredOn.localeCompare(a.occurredOn) || b.createdAt.localeCompare(a.createdAt))
  const recent = liveMovements.slice(0, 5)
  const hasMoreMovements = liveMovements.length > 5

  const liveCards = scopedCards.filter((c) => !c.archivedAt)
  const livePockets = snapshot?.pockets.filter((p) => !p.archivedAt) ?? []

  const viewedMember =
    scope.mode === 'person'
      ? snapshot?.memberships.find((m) => m.userId === scope.userId)
      : null
  const netWorthLabel =
    scope.mode === 'household'
      ? t('dashboard.netWorth')
      : scope.userId === user?.id
        ? t('dashboard.netWorthMine')
        : t('dashboard.netWorthOf', {
            name: casualNameOf(viewedMember, viewedMember?.displayName ?? ''),
          })

  if (!snapshot?.household) return null

  return (
    <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-muted">
            {t(greetingKey(), { name: casualNameOf(me, '—') })}
          </p>
          <p className="mt-1 font-serif text-2xl leading-tight">{snapshot.household.name}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2 lg:hidden">
          <HideValuesButton />
          <ViewScopeControl />
        </div>
      </div>

      <Link to="/net-worth" className="mt-4 block">
        <Card tone="solid" className="transition active:scale-[0.99]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium opacity-90">{netWorthLabel}</p>
              <Amount
                value={worth.net}
                hidden={hideValues}
                className="mt-1 block text-5xl leading-none"
              />
            </div>
            <span
              className="mt-0.5 hidden h-9 w-9 shrink-0 items-center justify-center rounded-full lg:flex"
              style={{
                background: 'color-mix(in srgb, var(--solid-fg) 16%, transparent)',
              }}
              aria-hidden
            >
              <DetailChevron />
            </span>
          </div>

          <div
            className="mt-4 grid grid-cols-2 gap-3 border-t pt-4"
            style={{ borderColor: 'color-mix(in srgb, var(--solid-fg) 20%, transparent)' }}
          >
            <div>
              <p className="text-xs opacity-75">{t('dashboard.assets')}</p>
              <Amount value={worth.assets} hidden={hideValues} className="text-lg" />
            </div>
            <div>
              <p className="text-xs opacity-75">{t('dashboard.debts')}</p>
              <Amount value={worth.debts} hidden={hideValues} className="text-lg" />
            </div>
          </div>
        </Card>
      </Link>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <Link to="/month">
          <Card className="h-full transition active:scale-[0.98]">
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 text-xs text-muted">{t('dashboard.monthSpend')}</p>
              <span
                className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted lg:flex"
                style={{ background: 'color-mix(in srgb, var(--line) 80%, transparent)' }}
                aria-hidden
              >
                <DetailChevron size={14} />
              </span>
            </div>
            <Amount value={spent} hidden={hideValues} className="text-2xl" />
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
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 text-xs text-muted">{t('dashboard.monthIncome')}</p>
              <span
                className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted lg:flex"
                style={{ background: 'color-mix(in srgb, var(--line) 80%, transparent)' }}
                aria-hidden
              >
                <DetailChevron size={14} />
              </span>
            </div>
            <Amount value={income} hidden={hideValues} className="text-2xl text-ok" />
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
          <div className="grid gap-2">
            {liveCards.map((card) => {
              const usage = cardUsageForMonth(card, snapshot.movements, today)
              const debt =
                card.kind === 'credit' ? creditCardBalance(card, snapshot.movements) : null
              const available =
                card.kind === 'credit' && card.creditLimit != null
                  ? card.creditLimit - (debt ?? 0)
                  : null
              return (
                <Link key={card.id} to={`/cards/${card.id}`} className="block">
                  <CardListRow
                    name={card.name}
                    bank={card.bank}
                    brand={card.brand}
                    kind={card.kind}
                    lastFour={card.lastFour}
                    debt={debt}
                    available={available}
                    usage={usage}
                    hideValues={hideValues}
                    detailChevron
                    ownerUserId={card.ownerUserId}
                    memberships={snapshot.memberships}
                  />
                </Link>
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
                <Amount
                  value={pocketBalance(pocket.id, snapshot.movements)}
                  hidden={hideValues}
                  className="text-xl"
                />
              </div>
            ))}
          </div>
        </>
      ) : null}

      <div className="mb-2 mt-6 flex items-center justify-between gap-2">
        <h2 className="font-semibold">{t('dashboard.recent')}</h2>
        {hasMoreMovements ? (
          <Link to="/month" className="text-sm text-teal">
            {t('dashboard.seeMore')}
          </Link>
        ) : null}
      </div>
      {recent.length === 0 ? (
        <Empty title={t('dashboard.empty')} body={t('dashboard.emptyHint')} />
      ) : (
        <MovementDayGroups
          movements={recent}
          renderRow={(movement) => (
            <MovementRow
              key={movement.id}
              movement={movement}
              snapshot={snapshot}
              showDate={false}
              hideValues={hideValues}
              onClick={() => openEdit(movement)}
            />
          )}
        />
      )}
    </div>
  )
}

