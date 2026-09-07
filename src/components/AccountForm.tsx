import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BankPicker } from './BankPicker'
import { OwnerPicker } from './OwnerPicker'
import { Button, Chip, Field, MoneyInput, Sheet, TextInput } from './ui'
import { saveAccount } from '../data/repo'
import { COLOMBIAN_BANKS } from '../domain/banks'
import { defaultAccountName, resolveEntityName } from '../domain/entityName'
import { newId, nowIso } from '../domain/ids'
import { parseDigits } from '../domain/money'
import type { Account, AccountType, Membership } from '../domain/types'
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
  memberships,
  onClose,
}: {
  open: boolean
  householdId: string
  existing: Account | null
  memberships: Membership[]
  onClose: () => void
}) {
  const { t } = useTranslation()
  const [familiarName, setFamiliarName] = useState('')
  const [type, setType] = useState<AccountType>('savings')
  const [bank, setBank] = useState('')
  const [customBank, setCustomBank] = useState('')
  const [lastFour, setLastFour] = useState('')
  const [opening, setOpening] = useState('')
  const [ownerUserId, setOwnerUserId] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    if (existing) {
      const split = splitBank(existing.bank)
      const auto = defaultAccountName({
        type: existing.type,
        bank: existing.bank,
        lastFour: existing.lastFour,
        typeLabel: t(`accounts.types.${existing.type}`),
      })
      setFamiliarName(existing.name === auto ? '' : existing.name)
      setType(existing.type)
      setBank(split.value)
      setCustomBank(split.custom)
      setLastFour(existing.lastFour ?? '')
      setOpening(existing.openingBalance ? String(existing.openingBalance) : '')
      setOwnerUserId(existing.ownerUserId ?? null)
      return
    }
    setFamiliarName('')
    setType('savings')
    setBank('')
    setCustomBank('')
    setLastFour('')
    setOpening('')
    setOwnerUserId(null)
  }, [open, existing, t])

  const needsBank = type !== 'cash'
  const resolvedBank = bank === '__other' ? customBank.trim() : bank
  const autoName = useMemo(
    () =>
      defaultAccountName({
        type,
        bank: needsBank ? resolvedBank : resolvedBank || null,
        lastFour: needsBank ? lastFour : null,
        typeLabel: t(`accounts.types.${type}`),
      }),
    [type, needsBank, resolvedBank, lastFour, t],
  )
  const canSave = useMemo(() => {
    if (needsBank && !resolvedBank) return false
    if (needsBank && lastFour.length !== 4) return false
    return true
  }, [needsBank, resolvedBank, lastFour])

  async function save() {
    if (!canSave) return
    const now = nowIso()
    const account: Account = {
      id: existing?.id ?? newId(),
      householdId,
      name: resolveEntityName(familiarName, autoName),
      type,
      bank: needsBank ? resolvedBank : resolvedBank || null,
      lastFour: needsBank && lastFour.length === 4 ? lastFour : null,
      openingBalance: parseDigits(opening),
      ownerUserId,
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
        <OwnerPicker
          value={ownerUserId}
          memberships={memberships}
          onChange={setOwnerUserId}
        />
        <Field label={t('accounts.familiarName')}>
          <TextInput
            value={familiarName}
            placeholder={
              autoName
                ? t('common.example', { value: autoName })
                : t('accounts.familiarNameHint')
            }
            onChange={(e) => setFamiliarName(e.target.value)}
          />
        </Field>
        <Button className="w-full" type="submit" disabled={!canSave}>
          {t('common.save')}
        </Button>
      </form>
    </Sheet>
  )
}

function LastFourInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useTranslation()
  return (
    <TextInput
      inputMode="numeric"
      autoComplete="off"
      maxLength={4}
      placeholder={t('common.example', { value: '1234' })}
      className="font-serif tracking-[0.3em]"
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 4))}
    />
  )
}
