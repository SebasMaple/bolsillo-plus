import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { saveCategory, saveMovement } from '../data/repo'
import { cardUsageForMonth } from '../domain/cardUsage'
import { CATEGORY_COLORS, CATEGORY_ICONS, styleForCategory } from '../domain/categoryMeta'
import { newId, nowIso } from '../domain/ids'
import { formatLastFour } from '../domain/money'
import { zonedYmd } from '../domain/periods'
import { sortByName } from '../domain/sort'
import type {
  Account,
  Card as CardEntity,
  Category,
  CategoryKind,
  Movement,
  MovementType,
  Pocket,
  Snapshot,
} from '../domain/types'
import { validateMovement } from '../domain/validate'
import { BankMark, CardBrandMark } from './BrandMark'
import { CategoryIcon, IconColorPickers } from './CategoryIcon'
import { Button, Field, MoneyInput, Sheet, TextInput } from './ui'
import { Keypad } from './Keypad'
import { TrophyIcon } from './TrophyIcon'

// ── Type metadata ────────────────────────────────────────────────────────────

// cssVar is the CSS variable name for each type's accent colour.
// We use inline styles for the tinted background because Tailwind's opacity
// modifier (bg-danger/10) doesn't work with CSS-variable-based colors.
const TYPE_CONFIG: Record<
  MovementType,
  { label: string; emoji: string; cssVar: string; textClass: string; borderClass: string; saveVariant: 'danger' | 'ok' | 'primary' | 'gold' }
> = {
  expense:        { label: 'movement.expense',  emoji: '↑', cssVar: '--danger', textClass: 'text-danger',        borderClass: 'border-danger',        saveVariant: 'danger'  },
  income:         { label: 'movement.income',   emoji: '↓', cssVar: '--ok',     textClass: 'text-ok',            borderClass: 'border-ok',            saveVariant: 'ok'      },
  transfer:       { label: 'movement.transfer', emoji: '⇄', cssVar: '--teal',   textClass: 'text-teal',          borderClass: 'border-teal',          saveVariant: 'primary' },
  pocket_allocate:{ label: 'movement.pocket',   emoji: '⊡', cssVar: '--gold',   textClass: 'text-[var(--gold)]', borderClass: 'border-[var(--gold)]', saveVariant: 'gold'    },
}

type PayVia = 'credit' | 'account' | 'pocket'

// ── Main component ───────────────────────────────────────────────────────────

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
  const [type, setType]                       = useState<MovementType>('expense')
  const [digits, setDigits]                   = useState('')
  const [categoryId, setCategoryId]           = useState<string | null>(null)
  const [accountId, setAccountId]             = useState<string | null>(null)
  const [toAccountId, setToAccountId]         = useState<string | null>(null)
  const [cardId, setCardId]                   = useState<string | null>(null)
  const [payVia, setPayVia]                   = useState<PayVia | null>(null)
  const [pocketId, setPocketId]               = useState<string | null>(null)
  const [allocateDirection, setAllocateDirection] = useState<'in' | 'out'>('in')
  const [description, setDescription]         = useState('')
  const [occurredOn, setOccurredOn]           = useState(zonedYmd())
  const [error, setError]                     = useState<string | null>(null)
  const [addingCategory, setAddingCategory]   = useState(false)

  const accounts = snapshot.accounts.filter((a) => !a.archivedAt)
  const cards    = snapshot.cards.filter((c) => !c.archivedAt)
  const creditCards = cards.filter((c) => c.kind === 'credit')
  const pockets  = snapshot.pockets.filter((p) => !p.archivedAt)
  const today = zonedYmd()
  const isEdit = Boolean(existing)
  const isVoided = Boolean(existing?.voidedAt)
  const readOnly = isVoided
  const existingId = existing?.id ?? null

  // Hydrate for edit, or reset for create, whenever the sheet opens / target changes.
  useEffect(() => {
    if (!open) return
    if (existing) {
      setType(existing.type)
      setDigits(String(existing.amount || ''))
      setCategoryId(existing.categoryId)
      setAccountId(existing.accountId)
      setToAccountId(existing.toAccountId)
      setCardId(existing.cardId)
      setPocketId(existing.pocketId)
      setAllocateDirection(existing.allocateDirection ?? 'in')
      setDescription(existing.description)
      setOccurredOn(existing.occurredOn)
      if (existing.cardId) setPayVia('credit')
      else if (existing.pocketId && (existing.type === 'expense' || existing.type === 'income')) {
        setPayVia('pocket')
      } else if (existing.accountId) setPayVia('account')
      else setPayVia(null)
    } else {
      setType('expense')
      setDigits('')
      setCategoryId(null)
      setAccountId(null)
      setToAccountId(null)
      setCardId(null)
      setPayVia(null)
      setPocketId(null)
      setAllocateDirection('in')
      setDescription('')
      setOccurredOn(zonedYmd())
    }
    setError(null)
    setAddingCategory(false)
    // Only re-hydrate when opening or switching movement — not on every snapshot tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- existing read intentionally at open/id change
  }, [open, existingId])

  const categories = useMemo(
    () =>
      sortByName(
        snapshot.categories.filter((c) => {
          if (c.archivedAt) return false
          if (type === 'income') return c.kind === 'income'
          if (type === 'expense') return c.kind === 'expense'
          return false
        }),
      ),
    [snapshot.categories, type],
  )

  const payModes = useMemo(() => {
    const modes: PayVia[] = []
    if (type === 'expense' && creditCards.length > 0) modes.push('credit')
    if (accounts.length > 0) modes.push('account')
    if (pockets.length > 0) modes.push('pocket')
    return modes
  }, [type, creditCards.length, accounts.length, pockets.length])

  const needsPayViaChoice = payModes.length > 1

  const draft = useMemo(() => {
    const amount = Number(digits || '0')
    return {
      type,
      amount,
      occurredOn,
      description: description.trim(),
      accountId:   type === 'pocket_allocate' ? null : accountId,
      toAccountId: type === 'transfer' ? toAccountId : null,
      cardId:      type === 'pocket_allocate' ? null : cardId,
      pocketId:    type === 'pocket_allocate' || type === 'expense' || type === 'income' ? pocketId : null,
      categoryId:  type === 'expense' || type === 'income' ? categoryId : null,
      allocateDirection: type === 'pocket_allocate' ? allocateDirection : null,
    }
  }, [type, digits, accountId, toAccountId, cardId, pocketId, categoryId, allocateDirection, description, occurredOn])

  const canSave = !readOnly && !validateMovement(draft, accounts, cards, snapshot.categories)

  async function save() {
    if (readOnly) return
    const invalid = validateMovement(draft, accounts, cards, snapshot.categories)
    if (invalid) { setError(t(`movement.error.${invalid}`)); return }
    const now = nowIso()
    const movement: Movement = {
      id: existing?.id ?? newId(),
      householdId: snapshot.household!.id,
      occurredOn:  draft.occurredOn,
      type:        draft.type,
      amount:      draft.amount,
      description: draft.description,
      accountId:   draft.accountId,
      toAccountId: draft.toAccountId,
      cardId:      draft.cardId,
      pocketId:    draft.pocketId,
      categoryId:  draft.categoryId,
      allocateDirection: draft.allocateDirection,
      createdBy: existing?.createdBy ?? userId,
      voidedAt:  existing?.voidedAt ?? null,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    await saveMovement(movement)
    onClose()
  }

  async function voidMovement() {
    if (!existing || existing.voidedAt) return
    if (!window.confirm(t('month.voidConfirm'))) return
    await saveMovement({
      ...existing,
      voidedAt: nowIso(),
      updatedAt: nowIso(),
    })
    onClose()
  }

  function switchPayVia(next: PayVia) {
    if (readOnly) return
    setPayVia(next)
    setAccountId(null)
    setCardId(null)
    setPocketId(null)
    setError(null)
  }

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
            onClick={() => {
              setType(key)
              setCategoryId(null)
              setAddingCategory(false)
              setAccountId(null)
              setToAccountId(null)
              setCardId(null)
              setPayVia(null)
              setPocketId(null)
            }}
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
      <div className="flex flex-wrap gap-2">
        {categories.map((category) => (
          <CategoryChip
            key={category.id}
            category={category}
            active={categoryId === category.id}
            onClick={readOnly ? undefined : () => { setCategoryId(category.id); setAddingCategory(false) }}
          />
        ))}
        {!readOnly ? (
          <button
            type="button"
            onClick={() => setAddingCategory((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition-colors ${
              addingCategory
                ? 'bg-teal text-[var(--bg)]'
                : 'border border-dashed border-line bg-transparent text-muted hover:border-teal hover:text-teal'
            }`}
          >
            <span className="text-base leading-none">{addingCategory ? '×' : '+'}</span>
            {t('movement.addCategory')}
          </button>
        ) : null}
      </div>

      {addingCategory && !readOnly ? (
        <AddCategoryForm
          householdId={snapshot.household!.id}
          kind={type}
          onCreated={(id) => { setCategoryId(id); setAddingCategory(false) }}
        />
      ) : null}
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
                  ? 'border-[var(--gold)] text-[var(--gold)]'
                  : 'border-teal text-teal'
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
          today={today}
          value={cardId}
          onChange={readOnly ? () => undefined : setCardId}
          empty={t('accounts.emptyCards')}
        />
      ) : null}

      {showAccountOptions ? (
        <AccountOptions
          accounts={accounts}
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
            value={accountId}
            onChange={readOnly ? () => undefined : setAccountId}
          />
        </Section>
        <Section label={t('movement.to')}>
          <AccountOptions
            accounts={accounts}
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
                activeClass="border-[var(--gold)] text-[var(--gold)]"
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
    <Field label={t('movement.date')}>
      <TextInput
        type="date"
        value={occurredOn}
        disabled={readOnly}
        onChange={(e) => setOccurredOn(e.target.value)}
      />
    </Field>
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
            autoFocus={!isEdit}
            value={digits}
            onChange={readOnly ? () => undefined : setDigits}
            placeholder="$0"
            className="py-4 text-center text-4xl"
            disabled={readOnly}
          />
        </Field>
      </div>
      <div className="mt-6 grid gap-6">
        {conceptField}
        {categorySection}
        {contextFields}
        {dateField}
      </div>
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      {!readOnly ? (
        <Button
          className="mt-5 w-full"
          variant={cfg.saveVariant}
          disabled={!canSave}
          onClick={() => void save()}
        >
          {isEdit ? t('movement.saveChanges') : t('movement.save')}
        </Button>
      ) : null}
      {isEdit && !isVoided ? (
        <Button
          className="mt-3 w-full"
          variant="ghost"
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
    <div>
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
  activeClass = 'border-teal text-teal',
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
      className={`rounded-2xl border-2 py-3 text-sm font-semibold transition-all disabled:opacity-60 ${
        active ? activeClass : 'border-transparent bg-[var(--bg-elevated)] text-muted'
      }`}
      style={active ? { backgroundColor: activeBg } : undefined}
    >
      {label}
    </button>
  )
}

function optionClass(active: boolean) {
  return `flex w-full min-h-touch items-center gap-2.5 rounded-2xl border-2 px-3 py-2.5 text-left transition-all ${
    active
      ? 'border-teal text-teal'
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
  value,
  onChange,
  empty,
}: {
  accounts: Account[]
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
            className={optionClass(active)}
            style={optionStyle(active)}
          >
            {account.bank ? (
              <BankMark bank={account.bank} size={28} />
            ) : (
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--bg)] text-xs text-muted"
                aria-hidden
              >
                $
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{account.name}</span>
              {four || account.bank ? (
                <span className={`block truncate text-xs ${active ? 'text-teal' : 'text-muted'}`}>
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
  today,
  value,
  onChange,
  empty,
}: {
  cards: CardEntity[]
  movements: Movement[]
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
            className={optionClass(active)}
            style={optionStyle(active)}
          >
            <span className="flex shrink-0 items-center gap-1">
              <BankMark bank={card.bank} size={28} />
              <CardBrandMark brand={card.brand} size={28} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{card.name}</span>
              <span className={`block truncate text-xs ${active ? 'text-teal' : 'text-muted'}`}>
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
                title={t('movement.useCounts')}
              >
                −1 · {usage.uses}/{usage.required}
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
            className={optionClass(active)}
            style={
              active
                ? {
                    backgroundColor: `color-mix(in srgb, ${pocket.color} 14%, var(--bg-elevated))`,
                    borderColor: pocket.color,
                    color: pocket.color,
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

// ── Category chip ────────────────────────────────────────────────────────────

function CategoryChip({ category, active, onClick }: {
  category: Category
  active?: boolean
  onClick?: () => void
}) {
  const { icon, color } = styleForCategory(category)
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-all disabled:opacity-90"
      style={
        active
          ? { background: color, borderColor: color, color: '#fff' }
          : { background: 'var(--bg-elevated)', borderColor: 'var(--line)', color: 'var(--ink-muted)' }
      }
    >
      <span style={{ color: active ? '#ffffffcc' : color }}>
        <CategoryIcon name={icon} size={14} />
      </span>
      {category.name}
    </button>
  )
}

// ── Add category inline form ─────────────────────────────────────────────────

function AddCategoryForm({ householdId, kind, onCreated }: {
  householdId: string
  kind: CategoryKind
  onCreated: (id: string) => void
}) {
  const { t } = useTranslation()
  const [name, setName]   = useState('')
  const [icon, setIcon]   = useState<(typeof CATEGORY_ICONS)[number]>(kind === 'income' ? 'salary' : 'other')
  const [color, setColor] = useState(CATEGORY_COLORS[0])
  const [busy, setBusy]   = useState(false)

  async function save() {
    if (!name.trim() || busy) return
    setBusy(true)
    const now = nowIso()
    const category: Category = {
      id: newId(), householdId,
      name: name.trim(), kind, icon, color,
      archivedAt: null, createdAt: now, updatedAt: now,
    }
    await saveCategory(category)
    onCreated(category.id)
  }

  return (
    <div className="mt-3 grid gap-3 rounded-2xl border border-line bg-[var(--bg-elevated)] p-4">
      <Field label={t('common.name')}>
        <TextInput autoFocus value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <IconColorPickers icon={icon} color={color} onIcon={setIcon} onColor={setColor} />
      <Button className="w-full" disabled={!name.trim() || busy} onClick={() => void save()}>
        {t('movement.saveCategory')}
      </Button>
    </div>
  )
}
