import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useMovementSheet } from '../state/movementSheet'
import { Amount, Card, Empty, Skeleton } from '../components/ui'
import { CardListRow } from '../components/CardFace'
import { DetailChevron } from '../components/DetailChevron'
import { CompositionBar, NetWorthMetrics } from '../components/NetWorthHero'
import { MovementDayGroups } from '../components/MovementDayGroups'
import { MovementRow } from '../components/MovementRow'
import { HideValuesButton } from '../components/HideValuesButton'
import { ViewScopeControl } from '../components/ViewScopeControl'
import {
  monthIncome,
  monthSpend,
  netWorthFromLedger,
} from '../domain/balances'
import { cardUsagesForMonth } from '../domain/cardUsage'
import { casualNameOf } from '../domain/memberName'
import { addMonths, monthBounds, monthKey, zonedYmd } from '../domain/periods'
import {
  filterAccounts,
  filterCards,
  filterMovementsForScope,
  filterProperties,
} from '../domain/viewScope'
import { getIncludePropertyInNetWorth } from '../lib/includeProperty'
import { useLedger } from '../lib/useLedger'
import {
  useMovementsInRange,
  useRecentMovements,
} from '../lib/useScopedMovements'
import { useResolvedViewScope } from '../lib/viewScope'
import { useAuth, useEntities, usePrefs } from '../state/AppProvider'
import type { Snapshot } from '../domain/types'

function greetingKey(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'dashboard.greetingMorning'
  if (hour < 18) return 'dashboard.greetingAfternoon'
  return 'dashboard.greetingEvening'
}

const RECENT_FETCH = 48
const RECENT_SHOW = 5

/** Main household summary: worth, month stats, cards, pockets, and recent movements. */
export function DashboardScreen() {
  const { t } = useTranslation()
  const { entities } = useEntities()
  const ledger = useLedger()
  const { user } = useAuth()
  const { hideValues } = usePrefs()
  const { openEdit } = useMovementSheet()
  const { scope } = useResolvedViewScope()
  const today = zonedYmd()
  const thisMonth = monthKey(today)
  const lastMonth = addMonths(thisMonth, -1)
  const statsRange = useMemo(() => {
    const start = monthBounds(lastMonth).start
    return { start, end: today }
  }, [lastMonth, today])
  const monthMovements = useMovementsInRange(statsRange.start, statsRange.end)
  const recentRaw = useRecentMovements(RECENT_FETCH)

  const me = entities?.memberships.find((m) => m.userId === user?.id)

  const scopedAccounts = useMemo(
    () => (entities ? filterAccounts(entities.accounts, scope) : []),
    [entities, scope],
  )
  const scopedCards = useMemo(
    () => (entities ? filterCards(entities.cards, scope) : []),
    [entities, scope],
  )

  const scopedMonthMovements = useMemo(() => {
    if (!entities || monthMovements === undefined) return []
    return filterMovementsForScope(
      monthMovements,
      entities.accounts,
      entities.cards,
      scope,
    )
  }, [entities, monthMovements, scope])

  const worth = useMemo(() => {
    if (!entities || !ledger) return { assets: 0, debts: 0, net: 0 }
    return netWorthFromLedger(
      ledger,
      scopedAccounts,
      scopedCards,
      filterProperties(entities.properties, scope),
      getIncludePropertyInNetWorth(),
    )
  }, [entities, ledger, scopedAccounts, scopedCards, scope])

  const spent = monthSpend(scopedMonthMovements, thisMonth)
  const income = monthIncome(scopedMonthMovements, thisMonth)
  const spentLast = monthSpend(scopedMonthMovements, lastMonth)
  const delta = spentLast === 0 ? null : Math.round(((spent - spentLast) / spentLast) * 100)

  const liveCards = scopedCards.filter((c) => !c.archivedAt)
  const usageByCard = useMemo(
    () => cardUsagesForMonth(liveCards, scopedMonthMovements, today, thisMonth),
    [liveCards, scopedMonthMovements, today, thisMonth],
  )

  const scopedRecent = useMemo(() => {
    if (!entities || recentRaw === undefined) return []
    return filterMovementsForScope(
      recentRaw,
      entities.accounts,
      entities.cards,
      scope,
    )
  }, [entities, recentRaw, scope])
  const recent = scopedRecent.slice(0, RECENT_SHOW)
  const hasMoreMovements = scopedRecent.length > RECENT_SHOW

  const rowSnapshot = useMemo<Snapshot | null>(() => {
    if (!entities) return null
    return { ...entities, movements: recent }
  }, [entities, recent])

  const livePockets = entities?.pockets.filter((p) => !p.archivedAt) ?? []

  const viewedMember =
    scope.mode === 'person'
      ? entities?.memberships.find((m) => m.userId === scope.userId)
      : null
  const netWorthLabel =
    scope.mode === 'household'
      ? t('dashboard.netWorth')
      : scope.userId === user?.id
        ? t('dashboard.netWorthMine')
        : t('dashboard.netWorthOf', {
            name: casualNameOf(viewedMember, viewedMember?.displayName ?? ''),
          })

  if (!entities?.household) return null

  if (!ledger || monthMovements === undefined || recentRaw === undefined) {
    return (
      <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8" aria-busy="true">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="mt-2 h-8 w-56" />
        <Skeleton className="mt-6 h-52 w-full rounded-3xl" />
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Skeleton className="h-24 rounded-3xl" />
          <Skeleton className="h-24 rounded-3xl" />
        </div>
      </div>
    )
  }

  return (
    <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-muted">
            {t(greetingKey(), { name: casualNameOf(me, '—') })}
          </p>
          <p className="mt-1 font-serif text-2xl leading-tight">{entities.household.name}</p>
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
              <p className="mt-2 text-sm opacity-75">{t('netWorth.formula')}</p>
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

          <div className="mt-5">
            <CompositionBar assets={worth.assets} debts={worth.debts} compact />
          </div>

          <div
            className="mt-4 border-t pt-4"
            style={{ borderColor: 'color-mix(in srgb, var(--solid-fg) 20%, transparent)' }}
          >
            <NetWorthMetrics
              assets={worth.assets}
              debts={worth.debts}
              hidden={hideValues}
            />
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
              const usage = usageByCard.get(card.id)!
              const debt =
                card.kind === 'credit'
                  ? (ledger.creditCards.get(card.id) ?? card.openingBalance)
                  : null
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
                    memberships={entities.memberships}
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
                  value={ledger.pockets.get(pocket.id) ?? 0}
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
      {recent.length === 0 || !rowSnapshot ? (
        <Empty title={t('dashboard.empty')} body={t('dashboard.emptyHint')} />
      ) : (
        <MovementDayGroups
          movements={recent}
          renderRow={(movement) => (
            <MovementRow
              key={movement.id}
              movement={movement}
              snapshot={rowSnapshot}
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
