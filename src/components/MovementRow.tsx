import { useTranslation } from 'react-i18next'
import { categoryPathLabel } from '../domain/categories'
import { styleForCategory } from '../domain/categoryMeta'
import { formatDayLabel } from '../domain/formatDay'
import { formatCop } from '../domain/money'
import { movementTitle } from '../domain/movementLabel'
import { zonedYmd } from '../domain/periods'
import { HIDDEN_AMOUNT } from '../lib/hideValues'
import type { Account, Card as CardEntity, Category, Movement, Pocket, Snapshot } from '../domain/types'
import { CategoryIcon } from './CategoryIcon'
import { OwnerDot } from './OwnerBadge'

const TYPE_LABEL: Record<Movement['type'], string> = {
  expense: 'movement.expense',
  income: 'movement.income',
  transfer: 'movement.transfer',
  pocket_allocate: 'movement.pocket',
}

const TYPE_ACCENT: Record<Movement['type'], string> = {
  expense: 'var(--danger)',
  income: 'var(--ok)',
  transfer: 'var(--teal)',
  pocket_allocate: 'var(--gold)',
}

export function MovementRow({
  movement,
  snapshot,
  onClick,
  showDate = true,
  whoName,
  showWho = true,
  /** When set with accountDelta, amount is signed relative to that account. */
  forAccountId,
  accountDelta,
  /** When set with cardDelta, amount is signed relative to credit-card debt. */
  forCardId,
  cardDelta,
  hideValues = false,
}: {
  movement: Movement
  snapshot: Snapshot
  onClick?: () => void
  showDate?: boolean
  /** Legacy text attribution; ignored when showWho is true (default). */
  whoName?: string | null
  /** Show creator avatar when household has multiple members. Default true. */
  showWho?: boolean
  forAccountId?: string
  accountDelta?: number
  forCardId?: string
  cardDelta?: number
  hideValues?: boolean
}) {
  const { t, i18n } = useTranslation()
  const category = snapshot.categories.find((c) => c.id === movement.categoryId)
  const account = snapshot.accounts.find((a) => a.id === movement.accountId)
  const toAccount = snapshot.accounts.find((a) => a.id === movement.toAccountId)
  const card = snapshot.cards.find((c) => c.id === movement.cardId)
  const pocket = snapshot.pockets.find((p) => p.id === movement.pocketId)
  const company = snapshot.companies.find((c) => c.id === movement.companyId)

  const concept = movement.description.trim()
  const categoryLabel = categoryPathLabel(category, snapshot.categories)
  const title = movementTitle(movement, {
    category: categoryLabel,
    account: account?.name,
    typeLabel: t(TYPE_LABEL[movement.type]),
  })

  const dateLabel = formatDayLabel(movement.occurredOn, {
    today: zonedYmd(),
    locale: i18n.language,
    t,
  })

  const subtitle = buildSubtitle({
    movement,
    concept,
    categoryLabel,
    account,
    toAccount,
    card,
    pocket,
    whoName: showWho ? null : whoName,
    showDate,
    dateLabel,
    t,
    hideAccountId: forAccountId,
    hideCardId: forCardId,
  })

  const isIncome = movement.type === 'income'
  const isExpense = movement.type === 'expense'
  const accent = TYPE_ACCENT[movement.type]
  const voided = Boolean(movement.voidedAt)
  const signedDelta =
    forCardId != null && cardDelta != null
      ? cardDelta
      : forAccountId != null && accountDelta != null
        ? accountDelta
        : null
  const useSignedDelta = signedDelta != null
  const amountClass = voided
    ? 'text-muted'
    : useSignedDelta
      ? signedDelta > 0
        ? forCardId
          ? 'text-danger'
          : 'text-ok'
        : signedDelta < 0
          ? forCardId
            ? 'text-ok'
            : 'text-danger'
          : 'text-muted'
      : isIncome
        ? 'text-ok'
        : isExpense
          ? 'text-danger'
          : 'text-muted'
  const amountLabel = hideValues
    ? HIDDEN_AMOUNT
    : useSignedDelta
      ? `${signedDelta > 0 ? '+' : signedDelta < 0 ? '−' : ''}${formatCop(Math.abs(signedDelta))}`
      : `${isIncome ? '+' : isExpense ? '−' : ''}${formatCop(movement.amount)}`

  const whoBadge =
    showWho ? (
      <OwnerDot
        userId={movement.createdBy}
        memberships={snapshot.memberships}
        size={18}
        className="max-w-[6.5rem]"
      />
    ) : null

  const inner = (
    <>
      <MovementAvatar category={category} accent={accent} type={movement.type} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className={`truncate font-medium leading-tight ${voided ? 'line-through' : ''}`}>
              {title}
              {voided ? (
                <span className="ml-1.5 text-xs font-semibold no-underline text-muted">
                  {t('month.voided')}
                </span>
              ) : null}
            </p>
            {company ? (
              <p className="mt-0.5 truncate text-xs font-medium text-teal">{company.name}</p>
            ) : null}
            {subtitle ? <p className="mt-0.5 truncate text-sm text-muted">{subtitle}</p> : null}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <span className={`font-serif tabular leading-tight ${amountClass}`}>{amountLabel}</span>
            {whoBadge}
          </div>
        </div>
      </div>
    </>
  )

  const rowClass = `flex min-w-0 w-full items-center gap-3 rounded-3xl bg-elevated p-4 shadow-card ${
    voided ? 'opacity-55' : ''
  }`

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${rowClass} text-left transition-opacity active:opacity-80`}
      >
        {inner}
      </button>
    )
  }

  return <div className={rowClass}>{inner}</div>
}

function MovementAvatar({
  category,
  accent,
  type,
}: {
  category: Category | undefined
  accent: string
  type: Movement['type']
}) {
  if (category) {
    const { icon, color } = styleForCategory(category)
    return (
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white"
        style={{ background: color }}
      >
        <CategoryIcon name={icon} size={16} />
      </span>
    )
  }

  const glyph =
    type === 'income' ? '↓' : type === 'expense' ? '↑' : type === 'transfer' ? '⇄' : '⊡'

  return (
    <span
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold"
      style={{
        color: accent,
        background: `color-mix(in srgb, ${accent} 14%, var(--bg-elevated))`,
      }}
      aria-hidden
    >
      {glyph}
    </span>
  )
}

function buildSubtitle({
  movement,
  concept,
  categoryLabel,
  account,
  toAccount,
  card,
  pocket,
  whoName,
  showDate,
  dateLabel,
  t,
  hideAccountId,
  hideCardId,
}: {
  movement: Movement
  concept: string
  categoryLabel: string | null
  account: Account | undefined
  toAccount: Account | undefined
  card: CardEntity | undefined
  pocket: Pocket | undefined
  whoName?: string | null
  showDate: boolean
  dateLabel: string
  t: (key: string) => string
  hideAccountId?: string
  hideCardId?: string
}): string {
  const parts: string[] = []
  if (showDate) parts.push(dateLabel)
  // When concept is the title, show category as context.
  if (concept && categoryLabel) parts.push(categoryLabel)
  if (movement.type === 'transfer') {
    const from = account?.name
    const to = toAccount?.name
    if (from && to) parts.push(`${from} → ${to}`)
    else if (from || to) parts.push(from ?? to ?? '')
  } else if (card && card.id !== hideCardId) {
    parts.push(card.name)
  } else if (account && account.id !== hideAccountId) {
    parts.push(account.name)
  }
  if (pocket && movement.type !== 'pocket_allocate') parts.push(pocket.name)
  if (movement.type === 'pocket_allocate' && pocket) {
    const dir =
      movement.allocateDirection === 'out'
        ? t('movement.allocateOut')
        : t('movement.allocateIn')
    parts.push(`${pocket.name} · ${dir}`)
  }
  if (whoName) parts.push(whoName)
  return parts.filter(Boolean).join(' · ')
}
