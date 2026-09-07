import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BankMark, CardBrandMark } from '../components/BrandMark'
import { CardForm } from '../components/CardForm'
import { MovementDayGroups } from '../components/MovementDayGroups'
import { MovementRow } from '../components/MovementRow'
import { OwnerBadge } from '../components/OwnerBadge'
import { ScreenHeader } from '../components/ScreenHeader'
import { Amount, Card, Chip, Empty } from '../components/ui'
import { creditCardBalance } from '../domain/balances'
import {
  CARD_PERIODS,
  cardPeriodSummary,
  movementDeltaForCard,
  resolveCardPeriod,
  type CardPeriodId,
} from '../domain/cardHistory'
import { cardUsageForMonth } from '../domain/cardUsage'
import { formatDayRangeLabel } from '../domain/formatDay'
import { formatCop, formatLastFour } from '../domain/money'
import { zonedYmd } from '../domain/periods'
import { useApp } from '../state/AppProvider'
import { useMovementSheet } from '../state/movementSheet'

export function CardDetailScreen() {
  const { t, i18n } = useTranslation()
  const { cardId } = useParams<{ cardId: string }>()
  const navigate = useNavigate()
  const { snapshot } = useApp()
  const { openEdit } = useMovementSheet()
  const [period, setPeriod] = useState<CardPeriodId>('30d')
  const [editing, setEditing] = useState(false)
  const today = zonedYmd()

  const card = snapshot?.cards.find((c) => c.id === cardId)
  const accounts = snapshot?.accounts.filter((a) => !a.archivedAt) ?? []

  const summary = useMemo(() => {
    if (!snapshot || !card) return null
    const bounds = resolveCardPeriod(period, today)
    return cardPeriodSummary(card, snapshot.movements, bounds)
  }, [snapshot, card, period, today])

  if (!snapshot?.household) return null

  if (!card) {
    return (
      <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8">
        <ScreenHeader title={t('accounts.cardDetailMissing')} fallback="/accounts" back />
        <Empty title={t('accounts.cardDetailMissing')} body={t('accounts.cardDetailMissingHint')} />
        <button
          type="button"
          className="mt-4 text-sm font-semibold text-teal"
          onClick={() => navigate('/accounts')}
        >
          {t('common.back')}
        </button>
      </div>
    )
  }

  const isCredit = card.kind === 'credit'
  const currentDebt = isCredit ? creditCardBalance(card, snapshot.movements) : 0
  const available =
    isCredit && card.creditLimit != null ? card.creditLimit - currentDebt : null
  const usage = cardUsageForMonth(card, snapshot.movements, today)
  const bounds = resolveCardPeriod(period, today)
  const rows = summary?.rows ?? []
  const opening = summary?.opening ?? card.openingBalance
  const closing = summary?.closing ?? currentDebt
  const change = summary?.change ?? 0
  const linkedAccount = card.linkedAccountId
    ? snapshot.accounts.find((a) => a.id === card.linkedAccountId)
    : null

  return (
    <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8">
      <ScreenHeader
        title={card.name}
        fallback="/accounts"
        back
        action={
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="shrink-0 rounded-full border border-line bg-elevated px-3 py-2 text-sm font-semibold text-teal transition active:scale-[0.97]"
          >
            {t('accounts.edit')}
          </button>
        }
      />

      <div className="mb-5 flex items-center gap-3">
        <BankMark bank={card.bank} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm text-muted">
              {t(isCredit ? 'accounts.credit' : 'accounts.debit')}
              {card.bank ? ` · ${card.bank}` : ''}
              {formatLastFour(card.lastFour) ? ` · ${formatLastFour(card.lastFour)}` : ''}
            </p>
            <OwnerBadge
              ownerUserId={card.ownerUserId}
              memberships={snapshot.memberships}
              size={20}
            />
          </div>
          {isCredit ? (
            <Amount value={currentDebt} className="text-2xl" />
          ) : (
            <p className="font-serif text-2xl text-muted">
              {linkedAccount ? linkedAccount.name : t('accounts.debit')}
            </p>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
            {card.brand ? (
              <span className="inline-flex items-center gap-1.5">
                <CardBrandMark brand={card.brand} size={18} />
                {t(`accounts.brands.${card.brand}`)}
              </span>
            ) : null}
            {available != null ? (
              <span>
                {t('accounts.available')}: {formatCop(available)}
              </span>
            ) : null}
            {card.minUsesPerPeriod != null ? (
              <span>{t('accounts.usage', { uses: usage.uses, required: usage.required })}</span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 no-scrollbar">
        {CARD_PERIODS.map((id) => (
          <Chip key={id} active={period === id} onClick={() => setPeriod(id)}>
            {t(`accounts.periods.${id}`)}
          </Chip>
        ))}
      </div>

      {isCredit ? (
        <Card className="mb-6 grid gap-3">
          <BalanceLine label={t('accounts.cardPeriodOpening')} value={opening} />
          <BalanceLine label={t('accounts.cardPeriodClosing')} value={closing} />
          <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
            <span className="text-sm text-muted">{t('accounts.periodChange')}</span>
            <span
              className={`font-serif tabular text-lg ${
                change > 0 ? 'text-danger' : change < 0 ? 'text-ok' : 'text-muted'
              }`}
            >
              {change > 0 ? '+' : ''}
              {formatCop(change)}
            </span>
          </div>
          {bounds.start ? (
            <p className="text-xs text-muted">
              {formatDayRangeLabel(bounds.start, bounds.end, {
                today,
                locale: i18n.language,
                t,
              })}
            </p>
          ) : (
            <p className="text-xs text-muted">{t('accounts.cardPeriodAllHint')}</p>
          )}
        </Card>
      ) : null}

      <h2 className="mb-3 font-semibold">{t('accounts.movements')}</h2>
      {rows.length === 0 ? (
        <Empty title={t('accounts.emptyMovements')} body={t('accounts.emptyMovementsHint')} />
      ) : (
        <MovementDayGroups
          movements={rows}
          renderRow={(movement) => {
            if (isCredit) {
              const delta = movementDeltaForCard(movement, card.id)
              return (
                <MovementRow
                  key={movement.id}
                  movement={movement}
                  snapshot={snapshot}
                  showDate={false}
                  forCardId={card.id}
                  cardDelta={delta}
                  onClick={() => openEdit(movement)}
                />
              )
            }
            return (
              <MovementRow
                key={movement.id}
                movement={movement}
                snapshot={snapshot}
                showDate={false}
                onClick={() => openEdit(movement)}
              />
            )
          }}
        />
      )}

      <CardForm
        open={editing}
        householdId={snapshot.household.id}
        existing={card}
        accounts={accounts}
        memberships={snapshot.memberships}
        onClose={() => setEditing(false)}
      />
    </div>
  )
}

function BalanceLine({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm text-muted">{label}</span>
      <Amount value={value} className="text-lg" />
    </div>
  )
}
