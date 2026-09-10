import { type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cardUsageForMonth } from '../domain/cardUsage'
import { formatLastFour } from '../domain/money'
import { sortByName } from '../domain/sort'
import type {
  Account,
  Card as CardEntity,
  Membership,
  Movement,
  MovementType,
  Pocket,
  Snapshot,
} from '../domain/types'
import { BankMark, CardBrandMark, CashMark } from './BrandMark'
import { CategoryPicker } from './CategoryPicker'
import { OwnerBadge } from './OwnerBadge'
import { Button, Chip, Field, MoneyInput, Sheet, TextInput } from './ui'
import { DateField } from './DateField'
import { Keypad } from './Keypad'
import { TrophyIcon } from './TrophyIcon'
import { TYPE_CONFIG } from './movementTypeConfig'
import { useMovementForm } from './useMovementForm'

export function MovementSheet({
  open, onClose, snapshot, userId, existing = null,
}: {
  open: boolean
  onClose: () => void
  snapshot: Snapshot
  userId: string
  existing?: Movement | null
}) {
  const { t } = useTranslation()
  const form = useMovementForm({ open, onClose, snapshot, userId, existing })
  const {
    type, digits, setDigits, categoryId, setCategoryId, accountId, setAccountId,
    toAccountId, setToAccountId, cardId, setCardId, payVia, pocketId, setPocketId,
    allocateDirection, setAllocateDirection, description, setDescription,
    occurredOn, setOccurredOn, companyId, setCompanyId, error, saving, amountInputRef,
    accounts, creditCards, pockets, companies, categories, today, isEdit, isVoided,
    readOnly, payModes, needsPayViaChoice, canSave, save, voidMovement, switchPayVia,
    switchType,
  } = form

  const cfg = TYPE_CONFIG[type]

  const typeSelector = (
    <div className="mb-5 grid grid-cols-4 gap-2">
      {(Object.entries(TYPE_CONFIG) as [MovementType, typeof cfg][]).map(([key, c]) => {
        const active = type === key
        return (
          <button
            key={key}
            type="button"
            disabled={readOnly}
            onClick={() => switchType(key)}
            className={`flex flex-col items-center gap-1 rounded-2xl border-2 px-1 py-3 text-xs font-semibold transition-all disabled:opacity-60 ${
              active
                ? `${c.textClass} ${c.borderClass}`
                : 'border-transparent bg-[var(--bg-elevated)] text-muted'
            }`}
            style={active ? { backgroundColor: `color-mix(in srgb, var(${c.cssVar}) 12%, var(--bg-elevated))` } : undefined}
          >
            <span className={`text-lg leading-none ${active ? c.textClass : 'text-muted'}`}>{c.emoji}</span>
            {t(c.label)}
          </button>
        )
      })}
    </div>
  )

  const conceptField = (
    <Field label={t('movement.description')}>
      <TextInput
        value={description}
        maxLength={200}
        placeholder={t('movement.descriptionHint')}
        disabled={readOnly}
        onChange={(e) => setDescription(e.target.value)}
      />
    </Field>
  )

  const categorySection = (type === 'expense' || type === 'income') ? (
    <Section label={t('movement.category')}>
      <CategoryPicker
        categories={categories}
        value={categoryId}
        onChange={setCategoryId}
        kind={type}
        householdId={snapshot.household!.id}
        readOnly={readOnly}
      />
    </Section>
  ) : null

  const companySection =
    (type === 'expense' || type === 'income') && companies.length > 0 ? (
      <Section label={t('movement.company')}>
        <div className="flex flex-wrap gap-2">
          <Chip
            active={companyId == null}
            onClick={() => !readOnly && setCompanyId(null)}
          >
            {t('movement.noCompany')}
          </Chip>
          {companies.map((c) => (
            <Chip
              key={c.id}
              active={companyId === c.id}
              onClick={() => !readOnly && setCompanyId(c.id)}
            >
              {c.name}
            </Chip>
          ))}
        </div>
      </Section>
    ) : null

  const activePayVia = needsPayViaChoice ? payVia : payModes[0] ?? null
  const showCreditOptions = activePayVia === 'credit'
  const showAccountOptions = activePayVia === 'account'
  const showPocketOptions = activePayVia === 'pocket'

  const paySourceSection = (type === 'expense' || type === 'income') ? (
    <Section label={type === 'expense' ? t('movement.paidWith') : t('movement.receivedIn')}>
      {needsPayViaChoice ? (
        <div
          className={`grid gap-2 ${payVia ? 'mb-3' : ''}`}
          style={{ gridTemplateColumns: `repeat(${payModes.length}, minmax(0, 1fr))` }}
        >
          {payModes.map((mode) => (
            <ModeButton
              key={mode}
              active={payVia === mode}
              onClick={() => switchPayVia(mode)}
              disabled={readOnly}
              label={
                mode === 'credit'
                  ? t('movement.creditCard')
                  : mode === 'account'
                    ? t('movement.account')
                    : t('movement.pocketLabel')
              }
              activeClass={
                mode === 'pocket'
                  ? 'border-line text-[var(--gold)]'
                  : 'border-line text-teal'
              }
              activeBg={
                mode === 'pocket'
                  ? 'color-mix(in srgb, var(--gold) 12%, var(--bg-elevated))'
                  : 'color-mix(in srgb, var(--teal) 12%, var(--bg-elevated))'
              }
            />
          ))}
        </div>
      ) : null}

      {showCreditOptions ? (
        <CardOptions
          cards={creditCards}
          movements={snapshot.movements}
          memberships={snapshot.memberships}
          today={today}
          value={cardId}
          onChange={readOnly ? () => undefined : setCardId}
          empty={t('accounts.emptyCards')}
        />
      ) : null}

      {showAccountOptions ? (
        <AccountOptions
          accounts={accounts}
          memberships={snapshot.memberships}
          value={accountId}
          onChange={readOnly ? () => undefined : setAccountId}
          empty={t('accounts.emptyAccounts')}
        />
      ) : null}

      {showPocketOptions ? (
        <PocketOptions
          pockets={sortByName(pockets)}
          value={pocketId}
          onChange={readOnly ? () => undefined : setPocketId}
          empty={t('pockets.empty')}
        />
      ) : null}
    </Section>
  ) : null

  const contextFields =
    type === 'transfer' ? (
      <>
        <Section label={t('movement.from')}>
          <AccountOptions
            accounts={accounts}
            memberships={snapshot.memberships}
            value={accountId}
            onChange={readOnly ? () => undefined : setAccountId}
          />
        </Section>
        <Section label={t('movement.to')}>
          <AccountOptions
            accounts={accounts}
            memberships={snapshot.memberships}
            value={toAccountId}
            onChange={readOnly ? () => undefined : setToAccountId}
          />
        </Section>
      </>
    ) : type === 'pocket_allocate' ? (
      <>
        <Section label={t('movement.pocket')}>
          <div className="grid grid-cols-2 gap-2">
            {(['in', 'out'] as const).map((dir) => (
              <ModeButton
                key={dir}
                active={allocateDirection === dir}
                onClick={() => !readOnly && setAllocateDirection(dir)}
                disabled={readOnly}
                label={dir === 'in' ? `↓ ${t('movement.allocateIn')}` : `↑ ${t('movement.allocateOut')}`}
                activeClass="border-line text-[var(--gold)]"
                activeBg="color-mix(in srgb, var(--gold) 12%, var(--bg-elevated))"
              />
            ))}
          </div>
        </Section>
        <Section label={t('movement.pocketLabel')}>
          <PocketOptions
            pockets={sortByName(pockets)}
            value={pocketId}
            onChange={readOnly ? () => undefined : setPocketId}
          />
        </Section>
      </>
    ) : (
      <>{paySourceSection}</>
    )

  const dateField = (
    <DateField
      label={t('movement.date')}
      value={occurredOn}
      onChange={setOccurredOn}
      disabled={readOnly}
    />
  )

  const body = (
    <>
      {isVoided ? (
        <p
          className="mb-4 rounded-2xl px-3 py-2.5 text-sm font-medium"
          style={{
            color: 'var(--ink-muted)',
            background: 'color-mix(in srgb, var(--line) 55%, var(--bg-elevated))',
          }}
        >
          {t('movement.voidedBanner')}
        </p>
      ) : null}
      {typeSelector}
      <div className="lg:hidden">
        <Keypad digits={digits} onChange={setDigits} disabled={readOnly} />
      </div>
      <div className="hidden lg:block">
        <Field label={t('movement.amount')}>
          <MoneyInput
            inputRef={amountInputRef}
            value={digits}
            onChange={setDigits}
            disabled={readOnly}
          />
        </Field>
      </div>
      <div className="mt-5 grid gap-5">
        {conceptField}
        {categorySection}
        {companySection}
        {contextFields}
        {dateField}
      </div>
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      {!readOnly ? (
        <Button
          className="mt-5 w-full"
          variant={cfg.saveVariant}
          disabled={!canSave || saving}
          onClick={() => void save()}
        >
          {isEdit ? t('movement.saveChanges') : t('movement.save')}
        </Button>
      ) : null}
      {isEdit && !isVoided ? (
        <Button
          className="mt-3 w-full"
          variant="ghost"
          disabled={saving}
          onClick={() => void voidMovement()}
        >
          <span className="text-danger">{t('month.void')}</span>
        </Button>
      ) : null}
    </>
  )

  return (
    <Sheet
      open={open}
      title={isEdit ? t('movement.edit') : t('movement.title')}
      onClose={onClose}
    >
      {body}
    </Sheet>
  )
}


// ── Section wrapper ──────────────────────────────────────────────────────────

function Section({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: ReactNode
}) {
  return (
    <div className="min-w-0">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</p>
        {hint ? <p className="text-xs text-muted">{hint}</p> : null}
      </div>
      {children}
    </div>
  )
}

// ── Mode toggle button ───────────────────────────────────────────────────────

function ModeButton({
  active,
  onClick,
  label,
  activeClass = 'border-line text-teal',
  activeBg = 'color-mix(in srgb, var(--teal) 12%, var(--bg-elevated))',
  disabled,
}: {
  active: boolean
  onClick: () => void
  label: string
  activeClass?: string
  activeBg?: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`min-w-0 rounded-2xl border px-1 py-3 text-center text-sm font-semibold leading-tight transition-all disabled:opacity-60 ${
        active ? activeClass : 'border-transparent bg-[var(--bg-elevated)] text-muted'
      }`}
      style={active ? { backgroundColor: activeBg } : undefined}
    >
      <span className="block truncate">{label}</span>
    </button>
  )
}

/** Selected = soft fill (not a focus ring). Focus teal is reserved for text inputs. */
function optionClass(active: boolean, hasSelection: boolean) {
  const dimmed = hasSelection && !active
  return `flex w-full min-h-touch items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition-all ${
    active
      ? 'border-line text-ink'
      : dimmed
        ? 'border-transparent bg-[var(--bg-elevated)] text-muted opacity-40'
        : 'border-transparent bg-[var(--bg-elevated)] text-ink'
  }`
}

function optionStyle(active: boolean) {
  return active
    ? { backgroundColor: 'color-mix(in srgb, var(--teal) 12%, var(--bg-elevated))' }
    : undefined
}

// ── Account options with bank mark ───────────────────────────────────────────

function AccountOptions({
  accounts,
  memberships,
  value,
  onChange,
  empty,
}: {
  accounts: Account[]
  memberships: Membership[]
  value: string | null
  onChange: (id: string | null) => void
  empty?: string
}) {
  if (accounts.length === 0) {
    return empty ? <p className="text-sm text-muted">{empty}</p> : null
  }
  return (
    <div className="grid gap-2">
      {accounts.map((account) => {
        const active = value === account.id
        const four = formatLastFour(account.lastFour)
        return (
          <button
            key={account.id}
            type="button"
            onClick={() => onChange(account.id)}
            className={optionClass(active, Boolean(value))}
            style={optionStyle(active)}
          >
            {account.bank ? (
              <BankMark bank={account.bank} size={28} />
            ) : (
              <CashMark size={28} />
            )}
            <span className="min-w-0 flex-1">
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="truncate text-sm font-semibold">{account.name}</span>
                <OwnerBadge
                  ownerUserId={account.ownerUserId}
                  memberships={memberships}
                  size={18}
                  showName={false}
                  className="shrink-0"
                />
              </span>
              {four || account.bank ? (
              <span className={`block truncate text-xs ${active ? 'opacity-80' : 'text-muted'}`}>
                  {[account.bank, four].filter(Boolean).join(' · ')}
                </span>
              ) : null}
            </span>
          </button>
        )
      })}
    </div>
  )
}

// ── Credit card options with brand + min-uses hint ───────────────────────────

function CardOptions({
  cards,
  movements,
  memberships,
  today,
  value,
  onChange,
  empty,
}: {
  cards: CardEntity[]
  movements: Movement[]
  memberships: Membership[]
  today: string
  value: string | null
  onChange: (id: string | null) => void
  empty?: string
}) {
  const { t } = useTranslation()
  if (cards.length === 0) {
    return empty ? <p className="text-sm text-muted">{empty}</p> : null
  }
  return (
    <div className="grid gap-2">
      {cards.map((card) => {
        const active = value === card.id
        const usage = cardUsageForMonth(card, movements, today)
        const four = formatLastFour(card.lastFour)
        const countsTowardMin = usage.required > 0 && usage.remainingUses > 0
        const met = usage.status === 'ok'
        return (
          <button
            key={card.id}
            type="button"
            onClick={() => onChange(card.id)}
            className={optionClass(active, Boolean(value))}
            style={optionStyle(active)}
          >
            <span className="flex shrink-0 items-center gap-1">
              <BankMark bank={card.bank} size={28} />
              <CardBrandMark brand={card.brand} size={28} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="truncate text-sm font-semibold">{card.name}</span>
                <OwnerBadge
                  ownerUserId={card.ownerUserId}
                  memberships={memberships}
                  size={18}
                  showName={false}
                  className="shrink-0"
                />
              </span>
              <span className={`block truncate text-xs ${active ? 'opacity-80' : 'text-muted'}`}>
                {[card.bank, four].filter(Boolean).join(' · ')}
              </span>
            </span>
            {countsTowardMin ? (
              <span
                className="shrink-0 rounded-full px-2 py-1 text-[11px] font-bold leading-none"
                style={{
                  color: 'var(--gold)',
                  background: 'color-mix(in srgb, var(--gold) 16%, var(--bg-elevated))',
                }}
                title={t('movement.useCountsPreview', {
                  from: usage.uses,
                  to: usage.uses + 1,
                  required: usage.required,
                })}
              >
                {usage.uses} → {usage.uses + 1}/{usage.required}
              </span>
            ) : null}
            {met ? (
              <span
                className="flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[11px] font-bold leading-none"
                style={{
                  color: 'var(--ok)',
                  background: 'color-mix(in srgb, var(--ok) 14%, var(--bg-elevated))',
                }}
                title={t('accounts.status.ok')}
              >
                <TrophyIcon size={12} />
                {usage.uses}/{usage.required}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

// ── Pocket options with color swatch ─────────────────────────────────────────

function PocketOptions({
  pockets,
  value,
  onChange,
  empty,
}: {
  pockets: Pocket[]
  value: string | null
  onChange: (id: string | null) => void
  empty?: string
}) {
  if (pockets.length === 0) {
    return empty ? <p className="text-sm text-muted">{empty}</p> : null
  }
  return (
    <div className="grid gap-2">
      {pockets.map((pocket) => {
        const active = value === pocket.id
        return (
          <button
            key={pocket.id}
            type="button"
            onClick={() => onChange(pocket.id)}
            className={optionClass(active, Boolean(value))}
            style={
              active
                ? {
                    backgroundColor: `color-mix(in srgb, ${pocket.color} 14%, var(--bg-elevated))`,
                  }
                : undefined
            }
          >
            <span
              className="h-3 w-3 shrink-0 rounded-full"
              style={{ background: pocket.color }}
              aria-hidden
            />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{pocket.name}</span>
          </button>
        )
      })}
    </div>
  )
}
