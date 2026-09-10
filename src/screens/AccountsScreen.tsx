import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AccountForm } from '../components/AccountForm'
import { BankMark, CashMark } from '../components/BrandMark'
import { CardFace, CardListRow, CardsViewToggle } from '../components/CardFace'
import { CardForm } from '../components/CardForm'
import { DetailChevron } from '../components/DetailChevron'
import { OwnerBadge } from '../components/OwnerBadge'
import { ViewScopeControl } from '../components/ViewScopeControl'
import { Amount, Card, SectionEmpty, Skeleton } from '../components/ui'
import { cardUsagesForMonth } from '../domain/cardUsage'
import { formatLastFour } from '../domain/money'
import { monthBounds, monthKey, zonedYmd } from '../domain/periods'
import { filterAccounts, filterCards } from '../domain/viewScope'
import { useCardsView } from '../lib/cardsView'
import { useLedger } from '../lib/useLedger'
import { useMovementsInRange } from '../lib/useScopedMovements'
import { useResolvedViewScope } from '../lib/viewScope'
import { useEntities } from '../state/AppProvider'

// Lists live accounts and cards; taps open detail history (or create sheets).
export function AccountsScreen() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { entities } = useEntities()
  const ledger = useLedger()
  const [creatingAccount, setCreatingAccount] = useState(false)
  const [creatingCard, setCreatingCard] = useState(false)
  const [cardsView, setCardsView] = useCardsView()
  const { scope } = useResolvedViewScope()
  const today = zonedYmd()
  const thisMonth = monthKey(today)
  const monthRange = monthBounds(thisMonth)
  const monthMovements = useMovementsInRange(monthRange.start, today)

  const allLiveAccounts = useMemo(
    () => (entities ? entities.accounts.filter((a) => !a.archivedAt) : []),
    [entities],
  )
  const accounts = useMemo(
    () => filterAccounts(allLiveAccounts, scope),
    [allLiveAccounts, scope],
  )
  const cards = useMemo(
    () =>
      entities
        ? filterCards(
            entities.cards.filter((c) => !c.archivedAt),
            scope,
          )
        : [],
    [entities, scope],
  )
  const usageByCard = useMemo(
    () =>
      monthMovements
        ? cardUsagesForMonth(cards, monthMovements, today, thisMonth)
        : new Map(),
    [cards, monthMovements, today, thisMonth],
  )

  if (!entities?.household) return null

  if (!ledger || monthMovements === undefined) {
    return (
      <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8" aria-busy="true">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="mt-6 h-24 w-full" />
        <Skeleton className="mt-3 h-24 w-full" />
      </div>
    )
  }

  return (
    <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8">
      <div className="mb-6 flex items-start justify-between gap-3">
        <h1 className="min-w-0 font-serif text-3xl">{t('accounts.title')}</h1>
        <ViewScopeControl className="lg:hidden" />
      </div>

      <section>
        <SectionHeading
          title={t('accounts.sectionAccounts')}
          addLabel={t('accounts.addAccount')}
          onAdd={() => setCreatingAccount(true)}
        />
        {accounts.length === 0 ? (
          <SectionEmpty
            body={t('accounts.emptyAccounts')}
            actionLabel={t('accounts.addAccount')}
            onAction={() => setCreatingAccount(true)}
          />
        ) : (
          <div className="grid gap-2">
            {accounts.map((account) => (
              <button
                key={account.id}
                type="button"
                className="text-left"
                onClick={() => navigate(`/accounts/${account.id}`)}
              >
                <Card className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {account.type === 'cash' || !account.bank ? (
                      <CashMark />
                    ) : (
                      <BankMark bank={account.bank} />
                    )}
                    <div className="min-w-0">
                      <p className="flex min-w-0 items-center gap-1.5 font-semibold">
                        <span className="truncate">{account.name}</span>
                        <OwnerBadge
                          ownerUserId={account.ownerUserId}
                          memberships={entities.memberships}
                          size={20}
                          className="shrink-0"
                        />
                      </p>
                      <p className="text-sm text-muted">
                        {t(`accounts.types.${account.type}`)}
                        {account.bank ? ` · ${account.bank}` : ''}
                        {formatLastFour(account.lastFour)
                          ? ` · ${formatLastFour(account.lastFour)}`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Amount
                      value={ledger.accounts.get(account.id) ?? account.openingBalance}
                      className="text-xl"
                    />
                    <span
                      className="hidden h-7 w-7 items-center justify-center rounded-full text-muted lg:flex"
                      style={{ background: 'color-mix(in srgb, var(--line) 80%, transparent)' }}
                      aria-hidden
                    >
                      <DetailChevron size={14} />
                    </span>
                  </div>
                </Card>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="mt-8">
        <SectionHeading
          title={t('accounts.sectionCards')}
          addLabel={t('accounts.addCard')}
          onAdd={() => setCreatingCard(true)}
          leading={
            cards.length > 0 ? (
              <CardsViewToggle view={cardsView} onChange={setCardsView} />
            ) : null
          }
        />
        {cards.length === 0 ? (
          <SectionEmpty
            body={t('accounts.emptyCards')}
            actionLabel={t('accounts.addCard')}
            onAction={() => setCreatingCard(true)}
          />
        ) : cardsView === 'plastic' ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {cards.map((card) => {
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
                <button
                  key={card.id}
                  type="button"
                  className="w-full text-left transition active:scale-[0.99]"
                  onClick={() => navigate(`/cards/${card.id}`)}
                >
                  <CardFace
                    name={card.name}
                    bank={card.bank}
                    brand={card.brand}
                    kind={card.kind}
                    lastFour={card.lastFour}
                    debt={debt}
                    available={available}
                    creditLimit={card.creditLimit}
                    usage={usage}
                    detailChevron
                    ownerUserId={card.ownerUserId}
                    memberships={entities.memberships}
                  />
                </button>
              )
            })}
          </div>
        ) : (
          <div className="grid gap-2">
            {cards.map((card) => {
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
                <button
                  key={card.id}
                  type="button"
                  className="w-full text-left"
                  onClick={() => navigate(`/cards/${card.id}`)}
                >
                  <CardListRow
                    name={card.name}
                    bank={card.bank}
                    brand={card.brand}
                    kind={card.kind}
                    lastFour={card.lastFour}
                    debt={debt}
                    available={available}
                    usage={usage}
                    detailChevron
                    ownerUserId={card.ownerUserId}
                    memberships={entities.memberships}
                  />
                </button>
              )
            })}
          </div>
        )}
      </section>

      <AccountForm
        open={creatingAccount}
        householdId={entities.household.id}
        existing={null}
        memberships={entities.memberships}
        onClose={() => setCreatingAccount(false)}
      />
      <CardForm
        open={creatingCard}
        householdId={entities.household.id}
        existing={null}
        accounts={allLiveAccounts}
        memberships={entities.memberships}
        onClose={() => setCreatingCard(false)}
      />
    </div>
  )
}

function SectionHeading({
  title,
  addLabel,
  onAdd,
  leading,
}: {
  title: string
  addLabel: string
  onAdd: () => void
  leading?: ReactNode
}) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="min-w-0 font-semibold">{title}</h2>
      <div className="flex shrink-0 items-center gap-2">
        {leading}
        <button
          type="button"
          onClick={onAdd}
          aria-label={addLabel}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-elevated text-teal transition active:scale-[0.96]"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden>
            <path
              d="M12 5v14M5 12h14"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    </div>
  )
}
