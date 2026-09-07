import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useMovementSheet } from '../state/movementSheet'
import { Amount, Card, Empty } from '../components/ui'
import { CardListRow } from '../components/CardFace'
import { DetailChevron } from '../components/DetailChevron'
import { MovementRow } from '../components/MovementRow'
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
import { useHideValues } from '../lib/hideValues'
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
  const { snapshot, user } = useApp()
  const { openEdit } = useMovementSheet()
  const { hidden: hideValues, toggle: toggleHideValues } = useHideValues()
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
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-muted">
            {t(greetingKey(), { name: casualNameOf(me, '—') })}
          </p>
          <p className="mt-1 font-serif text-2xl leading-tight">{snapshot.household.name}</p>
        </div>
        <button
          type="button"
          onClick={toggleHideValues}
          aria-pressed={hideValues}
          aria-label={hideValues ? t('dashboard.showValues') : t('dashboard.hideValues')}
          title={hideValues ? t('dashboard.showValues') : t('dashboard.hideValues')}
          className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-elevated text-muted transition active:scale-95"
        >
          {hideValues ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>

      <Link to="/net-worth" className="mt-4 block">
        <Card tone="solid" className="transition active:scale-[0.99]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium opacity-90">{t('dashboard.netWorth')}</p>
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
                <Link key={card.id} to="/accounts" className="block">
                  <CardListRow
                    name={card.name}
                    bank={card.bank}
                    brand={card.brand}
                    kind={card.kind}
                    lastFour={card.lastFour}
                    debt={debt}
                    available={available}
                    usage={usage}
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

      <h2 className="mb-2 mt-6 font-semibold">{t('dashboard.recent')}</h2>
      {recent.length === 0 ? (
        <Empty title={t('dashboard.empty')} body={t('dashboard.emptyHint')} />
      ) : (
        <div className="grid min-w-0 gap-2">
          {recent.map((movement) => (
            <MovementRow
              key={movement.id}
              movement={movement}
              snapshot={snapshot}
              onClick={() => openEdit(movement)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden>
      <path
        d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="2.75" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  )
}

function EyeOffIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden>
      <path
        d="M3.5 3.5l17 17"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M9.9 5.6C10.6 5.4 11.3 5 12 5c6 0 9.5 7 9.5 7a16.6 16.6 0 0 1-3.4 3.9M6.1 6.5A16.4 16.4 0 0 0 2.5 12S6 19 12 19c1.5 0 2.9-.4 4.2-1"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10.1 10.2a2.75 2.75 0 0 0 3.7 3.7"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}
