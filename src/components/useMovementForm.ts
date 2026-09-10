import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { saveMovement } from '../data/repo'
import { newId, nowIso } from '../domain/ids'
import { zonedYmd } from '../domain/periods'
import { sortByName } from '../domain/sort'
import type { Movement, MovementType, Snapshot } from '../domain/types'
import { validateMovement } from '../domain/validate'

export type PayVia = 'credit' | 'account' | 'pocket'

/** Form state + save/void for the global movement sheet. */
export function useMovementForm({
  open,
  onClose,
  snapshot,
  userId,
  existing = null,
}: {
  open: boolean
  onClose: () => void
  snapshot: Snapshot
  userId: string
  existing?: Movement | null
}) {
  const { t } = useTranslation()
  const [type, setType] = useState<MovementType>('expense')
  const [digits, setDigits] = useState('')
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [accountId, setAccountId] = useState<string | null>(null)
  const [toAccountId, setToAccountId] = useState<string | null>(null)
  const [cardId, setCardId] = useState<string | null>(null)
  const [payVia, setPayVia] = useState<PayVia | null>(null)
  const [pocketId, setPocketId] = useState<string | null>(null)
  const [allocateDirection, setAllocateDirection] = useState<'in' | 'out'>('in')
  const [description, setDescription] = useState('')
  const [occurredOn, setOccurredOn] = useState(zonedYmd())
  const [companyId, setCompanyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const amountInputRef = useRef<HTMLInputElement>(null)

  const accounts = snapshot.accounts.filter((a) => !a.archivedAt)
  const cards = snapshot.cards.filter((c) => !c.archivedAt)
  const creditCards = cards.filter((c) => c.kind === 'credit')
  const pockets = snapshot.pockets.filter((p) => !p.archivedAt)
  const companies = snapshot.companies.filter((c) => !c.archivedAt)
  const today = zonedYmd()
  const isEdit = Boolean(existing)
  const isVoided = Boolean(existing?.voidedAt)
  const readOnly = isVoided
  const existingId = existing?.id ?? null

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
      setCompanyId(existing.companyId)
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
      setCompanyId(null)
    }
    setError(null)
    // Only re-hydrate when opening or switching movement — not on every snapshot tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- existing read intentionally at open/id change
  }, [open, existingId])

  useEffect(() => {
    if (!open || isEdit || readOnly) return
    const id = window.setTimeout(() => amountInputRef.current?.focus(), 0)
    return () => window.clearTimeout(id)
  }, [open, existingId, isEdit, readOnly])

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

  const draft = useMemo(
    () => ({
      type,
      amount: Number(digits || '0'),
      occurredOn,
      description: description.trim(),
      accountId: type === 'pocket_allocate' ? null : accountId,
      toAccountId: type === 'transfer' ? toAccountId : null,
      cardId: type === 'pocket_allocate' ? null : cardId,
      pocketId:
        type === 'pocket_allocate' || type === 'expense' || type === 'income' ? pocketId : null,
      categoryId: type === 'expense' || type === 'income' ? categoryId : null,
      allocateDirection: type === 'pocket_allocate' ? allocateDirection : null,
    }),
    [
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
    ],
  )

  const canSave =
    !readOnly && !saving && !validateMovement(draft, accounts, cards, snapshot.categories)

  async function save() {
    if (readOnly || saving) return
    const invalid = validateMovement(draft, accounts, cards, snapshot.categories)
    if (invalid) {
      setError(t(`movement.error.${invalid}`))
      return
    }
    const now = nowIso()
    const movement: Movement = {
      id: existing?.id ?? newId(),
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
      companyId: draft.type === 'expense' || draft.type === 'income' ? companyId : null,
      allocateDirection: draft.allocateDirection,
      createdBy: existing?.createdBy ?? userId,
      voidedAt: existing?.voidedAt ?? null,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    setSaving(true)
    setError(null)
    try {
      await saveMovement(movement)
      setSaving(false)
      onClose()
    } catch {
      setError(t('movement.error.saveFailed'))
      setSaving(false)
    }
  }

  async function voidMovement() {
    if (!existing || existing.voidedAt || saving) return
    if (!window.confirm(t('month.voidConfirm'))) return
    setSaving(true)
    setError(null)
    try {
      await saveMovement({
        ...existing,
        voidedAt: nowIso(),
        updatedAt: nowIso(),
      })
      setSaving(false)
      onClose()
    } catch {
      setError(t('movement.error.saveFailed'))
      setSaving(false)
    }
  }

  function switchPayVia(next: PayVia) {
    if (readOnly) return
    setPayVia(next)
    setAccountId(null)
    setCardId(null)
    setPocketId(null)
    setError(null)
  }

  function switchType(next: MovementType) {
    if (readOnly) return
    setType(next)
    setCategoryId(null)
    setAccountId(null)
    setToAccountId(null)
    setCardId(null)
    setPayVia(null)
    setPocketId(null)
  }

  return {
    type,
    digits,
    setDigits,
    categoryId,
    setCategoryId,
    accountId,
    setAccountId,
    toAccountId,
    setToAccountId,
    cardId,
    setCardId,
    payVia,
    pocketId,
    setPocketId,
    allocateDirection,
    setAllocateDirection,
    description,
    setDescription,
    occurredOn,
    setOccurredOn,
    companyId,
    setCompanyId,
    error,
    saving,
    amountInputRef,
    accounts,
    cards,
    creditCards,
    pockets,
    companies,
    categories,
    today,
    isEdit,
    isVoided,
    readOnly,
    payModes,
    needsPayViaChoice,
    canSave,
    save,
    voidMovement,
    switchPayVia,
    switchType,
  }
}
