import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BankPicker } from './BankPicker'
import { CardBrandMark } from './BrandMark'
import { OwnerPicker } from './OwnerPicker'
import { Button, Chip, Field, MoneyInput, Sheet, TextInput } from './ui'
import { saveCard } from '../data/repo'
import { CARD_BRANDS, COLOMBIAN_BANKS } from '../domain/banks'
import { defaultCardName, resolveEntityName } from '../domain/entityName'
import { newId, nowIso } from '../domain/ids'
import { parseDigits } from '../domain/money'
import type { Account, Card as CardEntity, CardBrand, CardKind, Membership } from '../domain/types'

const SELECT =
  'min-h-touch w-full rounded-2xl border border-line bg-elevated px-3 text-ink outline-none'

function splitBank(name: string | null | undefined): { value: string; custom: string } {
  if (!name) return { value: '', custom: '' }
  const known = COLOMBIAN_BANKS.some((bank) => bank.name === name)
  return known ? { value: name, custom: '' } : { value: '__other', custom: name }
}

export function CardForm({
  open,
  householdId,
  existing,
  accounts,
  memberships,
  onClose,
}: {
  open: boolean
  householdId: string
  existing: CardEntity | null
  accounts: Account[]
  memberships: Membership[]
  onClose: () => void
}) {
  const { t } = useTranslation()
  const [familiarName, setFamiliarName] = useState('')
  const [bank, setBank] = useState('')
  const [customBank, setCustomBank] = useState('')
  const [kind, setKind] = useState<CardKind>('credit')
  const [brand, setBrand] = useState<CardBrand>('visa')
  const [lastFour, setLastFour] = useState('')
  const [limit, setLimit] = useState('')
  const [minUses, setMinUses] = useState('')
  const [opening, setOpening] = useState('')
  const [linked, setLinked] = useState<string>(accounts[0]?.id ?? '')
  const [ownerUserId, setOwnerUserId] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    if (existing) {
      const split = splitBank(existing.bank)
      const brandKey = existing.brand ?? 'other'
      const auto = defaultCardName({
        brand: existing.brand,
        lastFour: existing.lastFour,
        brandLabel: t(`accounts.brands.${brandKey}`),
        bank: existing.bank,
      })
      setFamiliarName(existing.name === auto ? '' : existing.name)
      setBank(split.value)
      setCustomBank(split.custom)
      setKind(existing.kind)
      setBrand(existing.brand ?? 'visa')
      setLastFour(existing.lastFour ?? '')
      setLimit(existing.creditLimit ? String(existing.creditLimit) : '')
      setMinUses(existing.minUsesPerPeriod != null ? String(existing.minUsesPerPeriod) : '')
      setOpening(existing.openingBalance ? String(existing.openingBalance) : '')
      setLinked(existing.linkedAccountId ?? accounts[0]?.id ?? '')
      setOwnerUserId(existing.ownerUserId ?? null)
      return
    }
    setFamiliarName('')
    setBank('')
    setCustomBank('')
    setKind('credit')
    setBrand('visa')
    setLastFour('')
    setLimit('')
    setMinUses('')
    setOpening('')
    setLinked(accounts[0]?.id ?? '')
    setOwnerUserId(null)
  }, [open, existing, accounts, t])

  const resolvedBank = bank === '__other' ? customBank.trim() : bank
  const autoName = useMemo(
    () =>
      defaultCardName({
        brand,
        lastFour,
        brandLabel: t(`accounts.brands.${brand}`),
        bank: resolvedBank,
      }),
    [brand, lastFour, resolvedBank, t],
  )
  const canSave =
    resolvedBank.length > 0 && lastFour.length === 4 && (kind === 'debit' || !!brand)

  async function save() {
    if (!canSave) return
    const now = nowIso()
    const card: CardEntity = {
      id: existing?.id ?? newId(),
      householdId,
      name: resolveEntityName(familiarName, autoName),
      bank: resolvedBank,
      kind,
      brand,
      lastFour,
      creditLimit: kind === 'credit' && limit ? parseDigits(limit) : null,
      minUsesPerPeriod: minUses ? Number(minUses) : null,
      linkedAccountId: kind === 'debit' ? linked || null : null,
      openingBalance: kind === 'credit' ? parseDigits(opening) : 0,
      ownerUserId,
      archivedAt: existing?.archivedAt ?? null,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    await saveCard(card)
    onClose()
  }

  return (
    <Sheet open={open} title={existing ? t('accounts.editCard') : t('accounts.addCard')} onClose={onClose}>
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <BankPicker value={bank} custom={customBank} onValue={setBank} onCustom={setCustomBank} />
        <div className="flex gap-2">
          <Chip active={kind === 'credit'} onClick={() => setKind('credit')}>
            {t('accounts.credit')}
          </Chip>
          <Chip active={kind === 'debit'} onClick={() => setKind('debit')}>
            {t('accounts.debit')}
          </Chip>
        </div>
        <div>
          <p className="mb-1.5 text-sm font-medium text-muted">{t('accounts.brand')}</p>
          <div className="flex flex-wrap gap-2">
            {CARD_BRANDS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setBrand(item)}
                className={`flex min-h-touch items-center gap-2 rounded-2xl border px-3 ${
                  brand === item ? 'border-ink' : 'border-line'
                }`}
              >
                <CardBrandMark brand={item} size={24} />
                <span className="text-sm font-semibold">{t(`accounts.brands.${item}`)}</span>
              </button>
            ))}
          </div>
        </div>
        <Field label={t('accounts.lastFour')}>
          <LastFourInput value={lastFour} onChange={setLastFour} />
        </Field>
        {kind === 'credit' ? (
          <>
            <Field label={t('accounts.opening')}>
              <MoneyInput value={opening} onChange={setOpening} placeholder="$0" />
            </Field>
            <Field label={t('accounts.limit')}>
              <MoneyInput value={limit} onChange={setLimit} placeholder="$0" />
            </Field>
          </>
        ) : (
          <Field label={t('accounts.linked')}>
            <select className={SELECT} value={linked} onChange={(e) => setLinked(e.target.value)}>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label={t('accounts.minUses')}>
          <TextInput
            inputMode="numeric"
            value={minUses}
            placeholder={t('accounts.minUsesHint')}
            onChange={(e) => setMinUses(e.target.value.replace(/\D/g, '').slice(0, 2))}
          />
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
