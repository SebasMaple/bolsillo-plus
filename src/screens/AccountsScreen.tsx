import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { BankPicker } from '../components/BankPicker'
import { BankMark, CardBrandMark, CashMark } from '../components/BrandMark'
import { CardFace, CardListRow, CardsViewToggle } from '../components/CardFace'
import { Amount, Button, Card, Chip, Field, MoneyInput, Sheet, TextInput } from '../components/ui'
import { saveAccount, saveCard } from '../data/repo'
import { CARD_BRANDS, COLOMBIAN_BANKS } from '../domain/banks'
import { accountBalance, creditCardBalance } from '../domain/balances'
import { cardUsageForMonth } from '../domain/cardUsage'
import { newId, nowIso } from '../domain/ids'
import { formatLastFour, parseDigits } from '../domain/money'
import { zonedYmd } from '../domain/periods'
import type { Account, AccountType, Card as CardEntity, CardBrand, CardKind } from '../domain/types'
import { ACCOUNT_TYPES } from '../domain/types'
import { useCardsView } from '../lib/cardsView'
import { useApp } from '../state/AppProvider'

const SELECT =
  'min-h-touch w-full rounded-2xl border border-line bg-elevated px-3 text-ink outline-none'

// Splits a saved bank value into dropdown selection vs custom free-text fallback.
function splitBank(name: string | null | undefined): { value: string; custom: string } {
  if (!name) return { value: '', custom: '' }
  const known = COLOMBIAN_BANKS.some((bank) => bank.name === name)
  return known ? { value: name, custom: '' } : { value: '__other', custom: name }
}

// Lists live accounts and cards and opens the same forms for create/edit flows.
export function AccountsScreen() {
  const { t } = useTranslation()
  const { snapshot } = useApp()
  const [editingAccount, setEditingAccount] = useState<Account | null | 'new'>(null)
  const [editingCard, setEditingCard] = useState<CardEntity | null | 'new'>(null)
  const [cardsView, setCardsView] = useCardsView()
  const today = zonedYmd()

  if (!snapshot?.household) return null
  const accounts = snapshot.accounts.filter((a) => !a.archivedAt)
  const cards = snapshot.cards.filter((c) => !c.archivedAt)

  return (
    <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8">
      <h1 className="mb-6 font-serif text-3xl">{t('accounts.title')}</h1>

      <section>
        <SectionHeading
          title={t('accounts.sectionAccounts')}
          addLabel={t('accounts.addAccount')}
          onAdd={() => setEditingAccount('new')}
        />
        {accounts.length === 0 ? (
          <SectionEmpty
            body={t('accounts.emptyAccounts')}
            actionLabel={t('accounts.addAccount')}
            onAction={() => setEditingAccount('new')}
          />
        ) : (
          <div className="grid gap-2">
            {accounts.map((account) => (
              <button
                key={account.id}
                type="button"
                className="text-left"
                onClick={() => setEditingAccount(account)}
              >
                <Card className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {account.type === 'cash' || !account.bank ? (
                      <CashMark />
                    ) : (
                      <BankMark bank={account.bank} />
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold">{account.name}</p>
                      <p className="text-sm text-muted">
                        {t(`accounts.types.${account.type}`)}
                        {account.bank ? ` · ${account.bank}` : ''}
                        {formatLastFour(account.lastFour)
                          ? ` · ${formatLastFour(account.lastFour)}`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <Amount
                    value={accountBalance(account, snapshot.movements, snapshot.cards)}
                    className="shrink-0 text-xl"
                  />
                </Card>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="mt-8">
        <SectionHeading
          title={t('accounts.sectionCards')}
          addLabel={t('accounts.addCard')}
          onAdd={() => setEditingCard('new')}
          leading={
            cards.length > 0 ? (
              <CardsViewToggle view={cardsView} onChange={setCardsView} />
            ) : null
          }
        />
        {cards.length === 0 ? (
          <SectionEmpty
            body={t('accounts.emptyCards')}
            actionLabel={t('accounts.addCard')}
            onAction={() => setEditingCard('new')}
          />
        ) : cardsView === 'plastic' ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {cards.map((card) => {
              const usage = cardUsageForMonth(card, snapshot.movements, today)
              const debt = card.kind === 'credit' ? creditCardBalance(card, snapshot.movements) : null
              const available =
                card.kind === 'credit' && card.creditLimit != null
                  ? card.creditLimit - (debt ?? 0)
                  : null
              return (
                <button
                  key={card.id}
                  type="button"
                  className="w-full text-left transition active:scale-[0.99]"
                  onClick={() => setEditingCard(card)}
                >
                  <CardFace
                    name={card.name}
                    bank={card.bank}
                    brand={card.brand}
                    kind={card.kind}
                    lastFour={card.lastFour}
                    debt={debt}
                    available={available}
                    creditLimit={card.creditLimit}
                    usage={usage}
                  />
                </button>
              )
            })}
          </div>
        ) : (
          <div className="grid gap-2">
            {cards.map((card) => {
              const usage = cardUsageForMonth(card, snapshot.movements, today)
              const debt = card.kind === 'credit' ? creditCardBalance(card, snapshot.movements) : null
              const available =
                card.kind === 'credit' && card.creditLimit != null
                  ? card.creditLimit - (debt ?? 0)
                  : null
              return (
                <button
                  key={card.id}
                  type="button"
                  className="w-full text-left"
                  onClick={() => setEditingCard(card)}
                >
                  <CardListRow
                    name={card.name}
                    bank={card.bank}
                    brand={card.brand}
                    kind={card.kind}
                    lastFour={card.lastFour}
                    debt={debt}
                    available={available}
                    usage={usage}
                  />
                </button>
              )
            })}
          </div>
        )}
      </section>

      <AccountForm
        open={editingAccount != null}
        householdId={snapshot.household.id}
        existing={editingAccount && editingAccount !== 'new' ? editingAccount : null}
        onClose={() => setEditingAccount(null)}
      />
      <CardForm
        open={editingCard != null}
        householdId={snapshot.household.id}
        existing={editingCard && editingCard !== 'new' ? editingCard : null}
        accounts={accounts}
        onClose={() => setEditingCard(null)}
      />
    </div>
  )
}

// Section title with optional leading controls + add button.
function SectionHeading({
  title,
  addLabel,
  onAdd,
  leading,
}: {
  title: string
  addLabel: string
  onAdd: () => void
  leading?: ReactNode
}) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="min-w-0 font-semibold">{title}</h2>
      <div className="flex shrink-0 items-center gap-2">
        {leading}
        <button
          type="button"
          onClick={onAdd}
          aria-label={addLabel}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-elevated text-teal transition active:scale-[0.96]"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden>
            <path
              d="M12 5v14M5 12h14"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    </div>
  )
}

// Compact empty state for a section, with a primary CTA to add the first item.
function SectionEmpty({
  body,
  actionLabel,
  onAction,
}: {
  body: string
  actionLabel: string
  onAction: () => void
}) {
  return (
    <div
      className="rounded-3xl px-4 py-8 text-center"
      style={{
        background: 'color-mix(in srgb, var(--teal) 8%, var(--bg-elevated))',
        border: '1px dashed color-mix(in srgb, var(--teal) 28%, var(--line))',
      }}
    >
      <p className="mx-auto max-w-sm text-sm leading-relaxed text-muted">{body}</p>
      <Button className="mt-4" onClick={onAction}>
        {actionLabel}
      </Button>
    </div>
  )
}

// Reusable sheet for creating or editing a bank account.
function AccountForm({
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

  // Builds the final account payload and upserts it into local storage/cloud outbox.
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

// Reusable sheet for creating or editing a debit/credit card.
function CardForm({
  open,
  householdId,
  existing,
  accounts,
  onClose,
}: {
  open: boolean
  householdId: string
  existing: CardEntity | null
  accounts: Account[]
  onClose: () => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [bank, setBank] = useState('')
  const [customBank, setCustomBank] = useState('')
  const [kind, setKind] = useState<CardKind>('credit')
  const [brand, setBrand] = useState<CardBrand>('visa')
  const [lastFour, setLastFour] = useState('')
  const [limit, setLimit] = useState('')
  const [minUses, setMinUses] = useState('')
  const [opening, setOpening] = useState('')
  const [linked, setLinked] = useState<string>(accounts[0]?.id ?? '')

  useEffect(() => {
    if (!open) return
    if (existing) {
      const split = splitBank(existing.bank)
      setName(existing.name)
      setBank(split.value)
      setCustomBank(split.custom)
      setKind(existing.kind)
      setBrand(existing.brand ?? 'visa')
      setLastFour(existing.lastFour ?? '')
      setLimit(existing.creditLimit ? String(existing.creditLimit) : '')
      setMinUses(existing.minUsesPerPeriod != null ? String(existing.minUsesPerPeriod) : '')
      setOpening(existing.openingBalance ? String(existing.openingBalance) : '')
      setLinked(existing.linkedAccountId ?? accounts[0]?.id ?? '')
      return
    }
    setName('')
    setBank('')
    setCustomBank('')
    setKind('credit')
    setBrand('visa')
    setLastFour('')
    setLimit('')
    setMinUses('')
    setOpening('')
    setLinked(accounts[0]?.id ?? '')
  }, [open, existing, accounts])

  const resolvedBank = bank === '__other' ? customBank.trim() : bank
  const canSave =
    name.trim().length > 0 && resolvedBank.length > 0 && lastFour.length === 4 && (kind === 'debit' || !!brand)

  // Builds the final card payload and upserts it into local storage/cloud outbox.
  async function save() {
    if (!canSave) return
    const now = nowIso()
    const card: CardEntity = {
      id: existing?.id ?? newId(),
      householdId,
      name: name.trim(),
      bank: resolvedBank,
      kind,
      brand,
      lastFour,
      creditLimit: kind === 'credit' && limit ? parseDigits(limit) : null,
      minUsesPerPeriod: minUses ? Number(minUses) : null,
      linkedAccountId: kind === 'debit' ? linked || null : null,
      openingBalance: kind === 'credit' ? parseDigits(opening) : 0,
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
        <Field label={t('common.name')}>
          <TextInput value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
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
        <Button className="w-full" type="submit" disabled={!canSave}>
          {t('common.save')}
        </Button>
      </form>
    </Sheet>
  )
}


// Restricts the input to exactly the last four digits shown in the UI.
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
