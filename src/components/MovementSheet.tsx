import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { saveCategory, saveMovement } from '../data/repo'
import { CATEGORY_COLORS, CATEGORY_ICONS, styleForCategory } from '../domain/categoryMeta'
import { newId, nowIso } from '../domain/ids'
import { zonedYmd } from '../domain/periods'
import type { Category, CategoryKind, Movement, MovementType, Snapshot } from '../domain/types'
import { validateMovement } from '../domain/validate'
import { CategoryIcon, IconColorPickers } from './CategoryIcon'
import { Button, Field, MoneyInput, Sheet, TextInput } from './ui'
import { Keypad } from './Keypad'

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

// ── Main component ───────────────────────────────────────────────────────────

export function MovementSheet({
  open, onClose, snapshot, userId,
}: {
  open: boolean
  onClose: () => void
  snapshot: Snapshot
  userId: string
}) {
  const { t } = useTranslation()
  const [type, setType]                       = useState<MovementType>('expense')
  const [digits, setDigits]                   = useState('')
  const [categoryId, setCategoryId]           = useState<string | null>(null)
  const [accountId, setAccountId]             = useState<string | null>(null)
  const [toAccountId, setToAccountId]         = useState<string | null>(null)
  const [cardId, setCardId]                   = useState<string | null>(null)
  const [pocketId, setPocketId]               = useState<string | null>(null)
  const [allocateDirection, setAllocateDirection] = useState<'in' | 'out'>('in')
  const [description, setDescription]         = useState('')
  const [occurredOn, setOccurredOn]           = useState(zonedYmd())
  const [error, setError]                     = useState<string | null>(null)
  const [addingCategory, setAddingCategory]   = useState(false)

  const accounts = snapshot.accounts.filter((a) => !a.archivedAt)
  const cards    = snapshot.cards.filter((c) => !c.archivedAt)
  const pockets  = snapshot.pockets.filter((p) => !p.archivedAt)

  // Reset all fields every time the sheet opens.
  useEffect(() => {
    if (!open) return
    setType('expense')
    setDigits('')
    setCategoryId(null)
    setToAccountId(null)
    setCardId(null)
    setPocketId(null)
    setAllocateDirection('in')
    setDescription('')
    setOccurredOn(zonedYmd())
    setError(null)
    setAddingCategory(false)
    setAccountId(snapshot.accounts.find((a) => !a.archivedAt)?.id ?? null)
  }, [open])

  const categories = useMemo(() =>
    snapshot.categories.filter((c) => {
      if (c.archivedAt) return false
      if (type === 'income') return c.kind === 'income'
      if (type === 'expense') return c.kind === 'expense'
      return false
    }),
    [snapshot.categories, type],
  )

  const draft = useMemo(() => {
    const amount = Number(digits || '0')
    const selectedCard = cards.find((c) => c.id === cardId) ?? null
    let nextAccount = accountId
    if (type === 'expense' && selectedCard?.kind === 'debit' && selectedCard.linkedAccountId) {
      nextAccount = selectedCard.linkedAccountId
    }
    return {
      type,
      amount,
      occurredOn,
      description: description.trim(),
      accountId:   type === 'pocket_allocate' ? null : nextAccount,
      toAccountId: type === 'transfer' ? toAccountId : null,
      cardId:      type === 'pocket_allocate' ? null : cardId,
      pocketId:    type === 'pocket_allocate' || type === 'expense' || type === 'income' ? pocketId : null,
      categoryId:  type === 'expense' || type === 'income' ? categoryId : null,
      allocateDirection: type === 'pocket_allocate' ? allocateDirection : null,
    }
  }, [type, digits, accountId, toAccountId, cardId, pocketId, categoryId, allocateDirection, description, occurredOn, cards])

  const canSave = !validateMovement(draft, accounts, cards, snapshot.categories)

  async function save() {
    const invalid = validateMovement(draft, accounts, cards, snapshot.categories)
    if (invalid) { setError(t(`movement.error.${invalid}`)); return }
    const now = nowIso()
    const movement: Movement = {
      id: newId(),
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
      createdBy: userId,
      voidedAt:  null,
      createdAt: now,
      updatedAt: now,
    }
    await saveMovement(movement)
    onClose()
  }

  const cfg = TYPE_CONFIG[type]

  const typeSelector = (
    <div className="mb-4 grid grid-cols-4 gap-2">
      {(Object.entries(TYPE_CONFIG) as [MovementType, typeof cfg][]).map(([key, c]) => {
        const active = type === key
        return (
          <button
            key={key}
            type="button"
            onClick={() => { setType(key); setCategoryId(null); setAddingCategory(false) }}
            className={`flex flex-col items-center gap-1 rounded-2xl border-2 px-1 py-3 text-xs font-semibold transition-all ${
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

  const categorySection = (type === 'expense' || type === 'income') ? (
    <div className="mt-5 lg:mt-0">
      <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted">
        {t('movement.category')}
      </p>
      <div className="flex flex-wrap gap-2">
        {categories.map((category) => (
          <CategoryChip
            key={category.id}
            category={category}
            active={categoryId === category.id}
            onClick={() => { setCategoryId(category.id); setAddingCategory(false) }}
          />
        ))}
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
      </div>

      {addingCategory ? (
        <AddCategoryForm
          householdId={snapshot.household!.id}
          kind={type}
          onCreated={(id) => { setCategoryId(id); setAddingCategory(false) }}
        />
      ) : null}
    </div>
  ) : null

  const contextFields = type === 'transfer' ? (
    <div className="mt-4 grid gap-3 lg:mt-0">
      <Field label={t('movement.from')}>
        <Select value={accountId ?? ''} onChange={setAccountId}
          options={accounts.map((a) => ({ id: a.id, name: a.name }))} />
      </Field>
      <Field label={t('movement.to')}>
        <Select value={toAccountId ?? ''} onChange={setToAccountId}
          options={accounts.map((a) => ({ id: a.id, name: a.name }))} />
      </Field>
    </div>
  ) : type === 'pocket_allocate' ? (
    <div className="mt-4 grid gap-3 lg:mt-0">
      <div className="grid grid-cols-2 gap-2">
        {(['in', 'out'] as const).map((dir) => (
          <button
            key={dir}
            type="button"
            onClick={() => setAllocateDirection(dir)}
            className={`rounded-2xl border-2 py-3 text-sm font-semibold transition-all ${
              allocateDirection === dir
                ? 'border-[var(--gold)] text-[var(--gold)]'
                : 'border-transparent bg-[var(--bg-elevated)] text-muted'
            }`}
            style={
              allocateDirection === dir
                ? { backgroundColor: 'color-mix(in srgb, var(--gold) 12%, var(--bg-elevated))' }
                : undefined
            }
          >
            {dir === 'in' ? `↓ ${t('movement.allocateIn')}` : `↑ ${t('movement.allocateOut')}`}
          </button>
        ))}
      </div>
      <Field label={t('movement.pocketLabel')}>
        <Select value={pocketId ?? ''} onChange={setPocketId}
          options={pockets.map((p) => ({ id: p.id, name: p.name }))} />
      </Field>
    </div>
  ) : (
    <div className="mt-4 grid gap-3 lg:mt-0">
      <Field label={t('movement.account')}>
        <Select value={accountId ?? ''} onChange={setAccountId}
          options={accounts.map((a) => ({ id: a.id, name: a.name }))} />
      </Field>
      <Field label={t('movement.card')}>
        <Select value={cardId ?? ''} onChange={setCardId}
          allowEmpty={t('movement.noCard')}
          options={cards.map((c) => ({
            id: c.id,
            name: c.lastFour ? `${c.name} · ${c.lastFour}` : c.name,
          }))} />
      </Field>
      <Field label={t('movement.pocketLabel')}>
        <Select value={pocketId ?? ''} onChange={setPocketId}
          allowEmpty={t('movement.noPocket')}
          options={pockets.map((p) => ({ id: p.id, name: p.name }))} />
      </Field>
    </div>
  )

  const metaFields = (
    <div className="mt-4 grid gap-3">
      <Field label={t('movement.date')}>
        <TextInput type="date" value={occurredOn} onChange={(e) => setOccurredOn(e.target.value)} />
      </Field>
      <Field label={t('movement.description')}>
        <TextInput
          value={description}
          maxLength={200}
          placeholder={t('movement.descriptionHint')}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>
    </div>
  )

  return (
    <Sheet open={open} title={t('movement.title')} onClose={onClose}>
      {/* Mobile: stacked layout */}
      <div className="lg:hidden">
        {typeSelector}
        <Keypad digits={digits} onChange={setDigits} />
        {categorySection}
        {contextFields}
        {metaFields}
        {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
        <Button
          className="mt-5 w-full"
          variant={cfg.saveVariant}
          disabled={!canSave}
          onClick={() => void save()}
        >
          {t('movement.save')}
        </Button>
      </div>

      {/* Desktop: keyboard amount entry + tabbable fields */}
      <div className="hidden lg:block">
        {typeSelector}
        <div className="mt-2">
          <Field label={t('movement.amount')}>
            <MoneyInput
              autoFocus
              value={digits}
              onChange={setDigits}
              placeholder="$0"
              className="py-4 text-center text-4xl"
            />
          </Field>
        </div>
        {categorySection}
        {contextFields}
        {metaFields}
        {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
        <Button
          className="mt-5 w-full"
          variant={cfg.saveVariant}
          disabled={!canSave}
          onClick={() => void save()}
        >
          {t('movement.save')}
        </Button>
      </div>
    </Sheet>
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
      className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-all"
      style={
        active
          ? { background: color, borderColor: color, color: '#fff' }
          : { background: 'var(--bg-elevated)', borderColor: 'var(--line)', color: 'var(--ink-muted)' }
      }
    >
      {/* Icon always shows the category colour as a small dot of identity */}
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

// ── Select dropdown ──────────────────────────────────────────────────────────

/**
 * A styled select that wraps the native <select> in a positioned container
 * so the chevron sits comfortably inside, with proper padding on both sides.
 */
function Select({ value, onChange, options, allowEmpty }: {
  value: string
  onChange: (id: string | null) => void
  options: { id: string; name: string }[]
  allowEmpty?: string
}) {
  return (
    <div className="relative">
      <select
        className="min-h-touch w-full appearance-none rounded-2xl border border-line bg-[var(--bg-elevated)] pl-4 pr-10 text-ink outline-none"
        value={value}
        onChange={(e) => onChange(e.target.value || null)}
      >
        <option value="">{allowEmpty ?? '—'}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>{o.name}</option>
        ))}
      </select>
      {/* Chevron — absolutely positioned with right padding so it never clips */}
      <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </span>
    </div>
  )
}
