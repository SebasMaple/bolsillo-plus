import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BankMark, CardBrandMark } from '../components/BrandMark'
import { CardForm } from '../components/CardForm'
import { MovementDayGroups } from '../components/MovementDayGroups'
import { MovementRow } from '../components/MovementRow'
import { OwnerBadge } from '../components/OwnerBadge'
import { ScreenHeader } from '../components/ScreenHeader'
import { TrophyIcon } from '../components/TrophyIcon'
import { Amount, Button, Card, Empty, Skeleton } from '../components/ui'
import { PeriodFilter } from '../components/PeriodFilter'
import { creditCardBalance } from '../domain/balances'
import {
  cardPeriodSummary,
  movementDeltaForCard,
  resolveCardPeriod,
  type CardPeriodId,
} from '../domain/cardHistory'
import { cardUsageForMonth } from '../domain/cardUsage'
import { formatDayRangeLabel } from '../domain/formatDay'
import { formatCop, formatLastFour } from '../domain/money'
import { zonedYmd } from '../domain/periods'
import type { Snapshot } from '../domain/types'
import { usePagedList } from '../lib/usePagedList'
import { useCardMovements } from '../lib/useScopedMovements'
import { useEntities } from '../state/AppProvider'
import { useMovementSheet } from '../state/movementSheet'

export function CardDetailScreen() {
  const { t, i18n } = useTranslation()
  const { cardId } = useParams<{ cardId: string }>()
  const navigate = useNavigate()
  const { entities } = useEntities()
  const cardMovements = useCardMovements(cardId)
  const { openEdit } = useMovementSheet()
  const [period, setPeriod] = useState<CardPeriodId>('all')
  const [editing, setEditing] = useState(false)
  const today = zonedYmd()
  const paging = usePagedList(`${cardId}:${period}`)

  const snapshot = useMemo<Snapshot | null>(() => {
    if (!entities || cardMovements === undefined) return null
    return { ...entities, movements: cardMovements }
  }, [entities, cardMovements])

  const card = snapshot?.cards.find((c) => c.id === cardId)
  const accounts = snapshot?.accounts.filter((a) => !a.archivedAt) ?? []

  const summary = useMemo(() => {
    if (!snapshot || !card) return null
    const bounds = resolveCardPeriod(period, today)
    return cardPeriodSummary(card, snapshot.movements, bounds)
  }, [snapshot, card, period, today])

  if (!entities?.household) return null

  if (cardMovements === undefined) {
    return (
      <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="mt-6 h-24 w-full" />
        <Skeleton className="mt-4 h-32 w-full" />
      </div>
    )
  }

  if (!card || !snapshot) {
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
  const hasUsage = (card.minUsesPerPeriod ?? 0) > 0
  const usageStatusColor =
    usage.status === 'ok'
      ? 'var(--ok)'
      : usage.status === 'risk' || usage.status === 'missed'
        ? 'var(--danger)'
        : 'var(--ink)'
  const bounds = resolveCardPeriod(period, today)
  const rows = summary?.rows ?? []
  const opening = summary?.opening ?? card.openingBalance
  const closing = summary?.closing ?? currentDebt
  const change = summary?.change ?? 0
  const linkedAccount = card.linkedAccountId
    ? snapshot.accounts.find((a) => a.id === card.linkedAccountId)
    : null
  const last4 = formatLastFour(card.lastFour)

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

      <div className="mb-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <BankMark bank={card.bank} size={36} />
            {isCredit || card.brand ? <CardBrandMark brand={card.brand} size={36} /> : null}
          </div>
          <OwnerBadge
            ownerUserId={card.ownerUserId}
            memberships={snapshot.memberships}
            size={22}
          />
        </div>

        <p className="mt-3 text-sm text-muted">
          {t(isCredit ? 'accounts.credit' : 'accounts.debit')}
          {card.bank ? ` · ${card.bank}` : ''}
          {last4 ? ` · ${last4}` : ''}
        </p>

        {isCredit ? (
          <>
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-muted">
              {t('accounts.currentDebt')}
            </p>
            <Amount value={currentDebt} className="mt-1 block text-3xl leading-none" />

            {available != null || hasUsage ? (
              <div className="mt-4 flex flex-wrap gap-x-8 gap-y-3 border-t border-line pt-4">
                {available != null ? (
                  <div>
                    <p className="text-xs text-muted">{t('accounts.available')}</p>
                    <Amount value={available} className="mt-0.5 block text-lg leading-tight" />
                  </div>
                ) : null}
                {hasUsage ? (
                  <div>
                    <p className="text-xs text-muted">{t('accounts.usageLabel')}</p>
                    <p
                      className="mt-0.5 flex items-center gap-1 font-serif text-lg tabular leading-tight"
                      style={{ color: usageStatusColor }}
                    >
                      {usage.status === 'ok' ? <TrophyIcon size={14} /> : null}
                      {t('accounts.usage', { uses: usage.uses, required: usage.required })}
                    </p>
                    {usage.status !== 'none' ? (
                      <p className="mt-0.5 text-xs font-medium" style={{ color: usageStatusColor }}>
                        {t(`accounts.status.${usage.status}`)}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}
          </>
        ) : (
          <>
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-muted">
              {t('accounts.linked')}
            </p>
            <p className="mt-1 font-serif text-3xl leading-none">
              {linkedAccount ? linkedAccount.name : t('accounts.debit')}
            </p>
          </>
        )}
      </div>

      <PeriodFilter value={period} onChange={setPeriod} />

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
        <>
          <MovementDayGroups
            movements={paging.visibleSlice(rows)}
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
          {paging.hasMore(rows.length) ? (
            <Button
              variant="ghost"
              className="mt-4 w-full"
              onClick={() => paging.setShowAll(true)}
            >
              {t('common.showAll')}
            </Button>
          ) : null}
        </>
      )}

      <CardForm
        open={editing}
        householdId={snapshot.household!.id}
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
