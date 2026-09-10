import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AccountForm } from '../components/AccountForm'
import { BankMark, CashMark } from '../components/BrandMark'
import { MovementDayGroups } from '../components/MovementDayGroups'
import { MovementRow } from '../components/MovementRow'
import { OwnerBadge } from '../components/OwnerBadge'
import { ScreenHeader } from '../components/ScreenHeader'
import { Amount, Button, Card, Empty, Skeleton } from '../components/ui'
import { PeriodFilter } from '../components/PeriodFilter'
import {
  accountPeriodSummary,
  movementDeltaForAccount,
  resolveAccountPeriod,
  type AccountPeriodId,
} from '../domain/accountHistory'
import { accountBalance } from '../domain/balances'
import { formatDayRangeLabel } from '../domain/formatDay'
import { formatCop, formatLastFour } from '../domain/money'
import { zonedYmd } from '../domain/periods'
import type { Snapshot } from '../domain/types'
import { usePagedList } from '../lib/usePagedList'
import { useAccountMovements } from '../lib/useScopedMovements'
import { useEntities } from '../state/AppProvider'
import { useMovementSheet } from '../state/movementSheet'

export function AccountDetailScreen() {
  const { t, i18n } = useTranslation()
  const { accountId } = useParams<{ accountId: string }>()
  const navigate = useNavigate()
  const { entities } = useEntities()
  const accountMovements = useAccountMovements(accountId)
  const { openEdit } = useMovementSheet()
  const [period, setPeriod] = useState<AccountPeriodId>('all')
  const [editing, setEditing] = useState(false)
  const today = zonedYmd()
  const paging = usePagedList(`${accountId}:${period}`)

  const snapshot = useMemo<Snapshot | null>(() => {
    if (!entities || accountMovements === undefined) return null
    return { ...entities, movements: accountMovements }
  }, [entities, accountMovements])

  const account = snapshot?.accounts.find((a) => a.id === accountId)

  const summary = useMemo(() => {
    if (!snapshot || !account) return null
    const bounds = resolveAccountPeriod(period, today)
    return accountPeriodSummary(account, snapshot.movements, snapshot.cards, bounds)
  }, [snapshot, account, period, today])

  if (!entities?.household) return null

  if (accountMovements === undefined) {
    return (
      <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="mt-6 h-16 w-full" />
        <Skeleton className="mt-4 h-32 w-full" />
      </div>
    )
  }

  if (!account || !snapshot) {
    return (
      <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8">
        <ScreenHeader title={t('accounts.detailMissing')} fallback="/accounts" back />
        <Empty title={t('accounts.detailMissing')} body={t('accounts.detailMissingHint')} />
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

  const current = accountBalance(account, snapshot.movements, snapshot.cards)
  const bounds = resolveAccountPeriod(period, today)
  const rows = summary?.rows ?? []
  const opening = summary?.opening ?? account.openingBalance
  const closing = summary?.closing ?? current
  const change = summary?.change ?? 0

  return (
    <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8">
      <ScreenHeader
        title={account.name}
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
        {account.type === 'cash' || !account.bank ? <CashMark /> : <BankMark bank={account.bank} />}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm text-muted">
              {t(`accounts.types.${account.type}`)}
              {account.bank ? ` · ${account.bank}` : ''}
              {formatLastFour(account.lastFour) ? ` · ${formatLastFour(account.lastFour)}` : ''}
            </p>
            <OwnerBadge
              ownerUserId={account.ownerUserId}
              memberships={snapshot.memberships}
              size={20}
            />
          </div>
          <Amount value={current} className="text-2xl" />
        </div>
      </div>

      <PeriodFilter value={period} onChange={setPeriod} />

      <Card className="mb-6 grid gap-3">
        <BalanceLine label={t('accounts.periodOpening')} value={opening} />
        <BalanceLine label={t('accounts.periodClosing')} value={closing} />
        <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
          <span className="text-sm text-muted">{t('accounts.periodChange')}</span>
          <span
            className={`font-serif tabular text-lg ${
              change > 0 ? 'text-ok' : change < 0 ? 'text-danger' : 'text-muted'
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
          <p className="text-xs text-muted">{t('accounts.periodAllHint')}</p>
        )}
      </Card>

      <h2 className="mb-3 font-semibold">{t('accounts.movements')}</h2>
      {rows.length === 0 ? (
        <Empty title={t('accounts.emptyMovements')} body={t('accounts.emptyMovementsHint')} />
      ) : (
        <>
          <MovementDayGroups
            movements={paging.visibleSlice(rows)}
            renderRow={(movement) => {
              const delta = movementDeltaForAccount(movement, account.id, snapshot.cards)
              return (
                <MovementRow
                  key={movement.id}
                  movement={movement}
                  snapshot={snapshot}
                  showDate={false}
                  forAccountId={account.id}
                  accountDelta={delta}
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

      <AccountForm
        open={editing}
        householdId={snapshot.household!.id}
        existing={account}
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
