import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { saveCategory, saveMovement } from '../data/repo'
import { CATEGORY_COLORS, CATEGORY_ICONS, styleForCategory } from '../domain/categoryMeta'
import { newId, nowIso } from '../domain/ids'
import { zonedYmd } from '../domain/periods'
import type { Category, CategoryKind, Movement, MovementType, Snapshot } from '../domain/types'
import { validateMovement } from '../domain/validate'
import { CategoryIcon, IconColorPickers } from './CategoryIcon'
import { Button, Chip, Field, Sheet, TextInput } from './ui'
import { Keypad } from './Keypad'

const TYPE_STYLE: Record<MovementType, { active: string; idle: string }> = {
  expense: {
    active: 'border-transparent bg-danger text-white',
    idle: 'border border-danger bg-elevated text-danger',
  },
  income: {
    active: 'border-transparent bg-ok text-white',
    idle: 'border border-ok bg-elevated text-ok',
  },
  transfer: {
    active: 'border-transparent bg-teal text-[var(--bg)]',
    idle: 'border border-teal bg-elevated text-teal',
  },
  pocket_allocate: {
    active: 'border-transparent bg-gold text-[#1c2421]',
    idle: 'border border-gold bg-elevated text-[#8a6d2e]',
  },
}

const SAVE_VARIANT: Record<MovementType, 'danger' | 'ok' | 'primary' | 'gold'> = {
  expense: 'danger',
  income: 'ok',
  transfer: 'primary',
  pocket_allocate: 'gold',
}

export function MovementSheet({
  open,
  onClose,
  snapshot,
  userId,
}: {
  open: boolean
  onClose: () => void
  snapshot: Snapshot
  userId: string
}) {
  const { t } = useTranslation()
  const [type, setType] = useState<MovementType>('expense')
  const [digits, setDigits] = useState('')
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [accountId, setAccountId] = useState<string | null>(null)
  const [toAccountId, setToAccountId] = useState<string | null>(null)
  const [cardId, setCardId] = useState<string | null>(null)
  const [pocketId, setPocketId] = useState<string | null>(null)
  const [allocateDirection, setAllocateDirection] = useState<'in' | 'out'>('in')
  const [description, setDescription] = useState('')
  const [occurredOn, setOccurredOn] = useState(zonedYmd())
  const [error, setError] = useState<string | null>(null)
  const [addingCategory, setAddingCategory] = useState(false)

  const accounts = snapshot.accounts.filter((a) => !a.archivedAt)
  const cards = snapshot.cards.filter((c) => !c.archivedAt)
  const pockets = snapshot.pockets.filter((p) => !p.archivedAt)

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

  const categories = useMemo(
    () =>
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
      accountId: type === 'pocket_allocate' ? null : nextAccount,
      toAccountId: type === 'transfer' ? toAccountId : null,
      cardId: type === 'pocket_allocate' ? null : cardId,
      pocketId:
        type === 'pocket_allocate' || type === 'expense' || type === 'income' ? pocketId : null,
      categoryId: type === 'expense' || type === 'income' ? categoryId : null,
      allocateDirection: type === 'pocket_allocate' ? allocateDirection : null,
    }
  }, [
    type,
    digits,
    accountId,
    toAccountId,
    cardId,
    pocketId,
    categoryId,
    allocateDirection,
    description,
    occurredOn,
    cards,
  ])

  const canSave = !validateMovement(draft, accounts, cards, snapshot.categories)

  async function save() {
    const invalid = validateMovement(draft, accounts, cards, snapshot.categories)
    if (invalid) {
      setError(t(`movement.error.${invalid}`))
      return
    }
    const now = nowIso()
    const movement: Movement = {
      id: newId(),
      householdId: snapshot.household!.id,
      occurredOn: draft.occurredOn,
      type: draft.type,
      amount: draft.amount,
      description: draft.description,
      accountId: draft.accountId,
      toAccountId: draft.toAccountId,
      cardId: draft.cardId,
      pocketId: draft.pocketId,
      categoryId: draft.categoryId,
      allocateDirection: draft.allocateDirection,
      createdBy: userId,
      voidedAt: null,
      createdAt: now,
      updatedAt: now,
    }
    await saveMovement(movement)
    onClose()
  }

  return (
    <Sheet open={open} title={t('movement.title')} onClose={onClose}>
      <div className="mb-3 grid grid-cols-2 gap-2">
        {(['expense', 'income', 'transfer', 'pocket_allocate'] as MovementType[]).map((item) => (
          <Chip
            key={item}
            active={type === item}
            className="w-full"
            activeClassName={TYPE_STYLE[item].active}
            idleClassName={TYPE_STYLE[item].idle}
            onClick={() => {
              setType(item)
              setCategoryId(null)
              setAddingCategory(false)
            }}
          >
            {t(item === 'pocket_allocate' ? 'movement.pocket' : `movement.${item}`)}
          </Chip>
        ))}
      </div>
      <Keypad digits={digits} onChange={setDigits} />
      {type === 'expense' || type === 'income' ? (
        <div className="mt-4">
          <p className="mb-2 text-sm text-muted">{t('movement.category')}</p>
          <div className="flex flex-wrap gap-2">
            {categories.map((category) => (
              <CategoryChip
                key={category.id}
                category={category}
                active={categoryId === category.id}
                onClick={() => setCategoryId(category.id)}
              />
            ))}
            <Chip active={addingCategory} onClick={() => setAddingCategory((v) => !v)}>
              + {t('movement.addCategory')}
            </Chip>
          </div>
          {addingCategory ? (
            <AddCategoryForm
              householdId={snapshot.household!.id}
              kind={type}
              onCreated={(id) => {
                setCategoryId(id)
                setAddingCategory(false)
              }}
            />
          ) : null}
        </div>
      ) : null}

      {type === 'transfer' ? (
        <div className="mt-4 grid gap-3">
          <Field label={t('movement.from')}>
            <Select
              value={accountId ?? ''}
              onChange={setAccountId}
              options={accounts.map((a) => ({ id: a.id, name: a.name }))}
            />
          </Field>
          <Field label={t('movement.to')}>
            <Select
              value={toAccountId ?? ''}
              onChange={setToAccountId}
              options={accounts.map((a) => ({ id: a.id, name: a.name }))}
            />
          </Field>
        </div>
      ) : type === 'pocket_allocate' ? (
        <div className="mt-4 grid gap-3">
          <div className="flex gap-2">
            <Chip active={allocateDirection === 'in'} onClick={() => setAllocateDirection('in')}>
              {t('movement.allocateIn')}
            </Chip>
            <Chip active={allocateDirection === 'out'} onClick={() => setAllocateDirection('out')}>
              {t('movement.allocateOut')}
            </Chip>
          </div>
          <Field label={t('movement.pocketLabel')}>
            <Select
              value={pocketId ?? ''}
              onChange={setPocketId}
              options={pockets.map((p) => ({ id: p.id, name: p.name }))}
            />
          </Field>
        </div>
      ) : (
        <div className="mt-4 grid gap-3">
          <Field label={t('movement.account')}>
            <Select
              value={accountId ?? ''}
              onChange={setAccountId}
              options={accounts.map((a) => ({ id: a.id, name: a.name }))}
            />
          </Field>
          <Field label={t('movement.card')}>
            <Select
              value={cardId ?? ''}
              onChange={setCardId}
              allowEmpty={t('movement.noCard')}
              options={cards.map((c) => ({
                id: c.id,
                name: c.lastFour ? `${c.name} · ${c.bank} · ${c.lastFour}` : `${c.name} · ${c.bank}`,
              }))}
            />
          </Field>
          <Field label={t('movement.pocketLabel')}>
            <Select
              value={pocketId ?? ''}
              onChange={setPocketId}
              allowEmpty={t('movement.noPocket')}
              options={pockets.map((p) => ({ id: p.id, name: p.name }))}
            />
          </Field>
        </div>
      )}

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
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      <Button
        className="mt-4 w-full"
        type="submit"
        variant={SAVE_VARIANT[type]}
        disabled={!canSave}
        onClick={() => void save()}
      >
        {t('movement.save')}
      </Button>
    </Sheet>
  )
}

function CategoryChip({
  category,
  active,
  onClick,
}: {
  category: Category
  active?: boolean
  onClick?: () => void
}) {
  const { icon, color } = styleForCategory(category)
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-touch items-center gap-1.5 rounded-full px-3 text-sm font-semibold"
      style={{
        background: active ? color : `${color}22`,
        color: active ? '#fff' : color,
        boxShadow: active ? `0 0 0 2px ${color}` : undefined,
      }}
    >
      <CategoryIcon name={icon} size={15} />
      {category.name}
    </button>
  )
}

function AddCategoryForm({
  householdId,
  kind,
  onCreated,
}: {
  householdId: string
  kind: CategoryKind
  onCreated: (id: string) => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [icon, setIcon] = useState<(typeof CATEGORY_ICONS)[number]>(
    kind === 'income' ? 'salary' : 'other',
  )
  const [color, setColor] = useState(CATEGORY_COLORS[0])
  const [busy, setBusy] = useState(false)

  async function save() {
    if (!name.trim() || busy) return
    setBusy(true)
    const now = nowIso()
    const category: Category = {
      id: newId(),
      householdId,
      name: name.trim(),
      kind,
      icon,
      color,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    }
    await saveCategory(category)
    onCreated(category.id)
  }

  return (
    <div className="mt-3 grid gap-3 rounded-2xl border border-line bg-elevated p-3">
      <Field label={t('common.name')}>
        <TextInput value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <IconColorPickers icon={icon} color={color} onIcon={setIcon} onColor={setColor} />
      <Button className="w-full" disabled={!name.trim() || busy} onClick={() => void save()}>
        {t('movement.saveCategory')}
      </Button>
    </div>
  )
}

function Select({
  value,
  onChange,
  options,
  allowEmpty,
}: {
  value: string
  onChange: (id: string | null) => void
  options: { id: string; name: string }[]
  allowEmpty?: string
}) {
  return (
    <select
      className="min-h-touch w-full rounded-2xl border border-line bg-elevated px-3"
      value={value}
      onChange={(e) => onChange(e.target.value || null)}
    >
      <option value="">{allowEmpty ?? '—'}</option>
      {options.map((option) => (
        <option key={option.id} value={option.id}>
          {option.name}
        </option>
      ))}
    </select>
  )
}
