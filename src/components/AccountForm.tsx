import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BankPicker } from './BankPicker'
import { Button, Chip, Field, MoneyInput, Sheet, TextInput } from './ui'
import { saveAccount } from '../data/repo'
import { COLOMBIAN_BANKS } from '../domain/banks'
import { newId, nowIso } from '../domain/ids'
import { parseDigits } from '../domain/money'
import type { Account, AccountType } from '../domain/types'
import { ACCOUNT_TYPES } from '../domain/types'

// Splits a saved bank value into dropdown selection vs custom free-text fallback.
function splitBank(name: string | null | undefined): { value: string; custom: string } {
  if (!name) return { value: '', custom: '' }
  const known = COLOMBIAN_BANKS.some((bank) => bank.name === name)
  return known ? { value: name, custom: '' } : { value: '__other', custom: name }
}

// Reusable sheet for creating or editing a bank account.
export function AccountForm({
  open,
  householdId,
  existing,
  onClose,
}: {
  open: boolean
  householdId: string
  existing: Account | null
  onClose: () => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [type, setType] = useState<AccountType>('savings')
  const [bank, setBank] = useState('')
  const [customBank, setCustomBank] = useState('')
  const [lastFour, setLastFour] = useState('')
  const [opening, setOpening] = useState('')

  useEffect(() => {
    if (!open) return
    if (existing) {
      const split = splitBank(existing.bank)
      setName(existing.name)
      setType(existing.type)
      setBank(split.value)
      setCustomBank(split.custom)
      setLastFour(existing.lastFour ?? '')
      setOpening(existing.openingBalance ? String(existing.openingBalance) : '')
      return
    }
    setName('')
    setType('savings')
    setBank('')
    setCustomBank('')
    setLastFour('')
    setOpening('')
  }, [open, existing])

  const needsBank = type !== 'cash'
  const resolvedBank = bank === '__other' ? customBank.trim() : bank
  const canSave = useMemo(() => {
    if (!name.trim()) return false
    if (needsBank && !resolvedBank) return false
    if (needsBank && lastFour.length !== 4) return false
    return true
  }, [name, needsBank, resolvedBank, lastFour])

  async function save() {
    if (!canSave) return
    const now = nowIso()
    const account: Account = {
      id: existing?.id ?? newId(),
      householdId,
      name: name.trim(),
      type,
      bank: needsBank ? resolvedBank : resolvedBank || null,
      lastFour: needsBank && lastFour.length === 4 ? lastFour : null,
      openingBalance: parseDigits(opening),
      archivedAt: existing?.archivedAt ?? null,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    await saveAccount(account)
    onClose()
  }

  return (
    <Sheet
      open={open}
      title={existing ? t('accounts.editAccount') : t('accounts.addAccount')}
      onClose={onClose}
    >
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <Field label={t('common.name')}>
          <TextInput value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <div className="flex flex-wrap gap-2">
          {ACCOUNT_TYPES.map((item) => (
            <Chip key={item} active={type === item} onClick={() => setType(item)}>
              {t(`accounts.types.${item}`)}
            </Chip>
          ))}
        </div>
        {needsBank ? (
          <BankPicker value={bank} custom={customBank} onValue={setBank} onCustom={setCustomBank} />
        ) : null}
        {needsBank ? (
          <Field label={t('accounts.lastFour')}>
            <LastFourInput value={lastFour} onChange={setLastFour} />
          </Field>
        ) : null}
        <Field label={t('accounts.opening')}>
          <MoneyInput value={opening} onChange={setOpening} placeholder="$0" />
        </Field>
        <Button className="w-full" type="submit" disabled={!canSave}>
          {t('common.save')}
        </Button>
      </form>
    </Sheet>
  )
}

function LastFourInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <TextInput
      inputMode="numeric"
      autoComplete="off"
      maxLength={4}
      placeholder="1234"
      className="font-serif tracking-[0.3em]"
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 4))}
    />
  )
}
