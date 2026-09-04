import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { COLOMBIAN_BANKS } from '../domain/banks'
import { BankMark } from './BrandMark'
import { Field, TextInput } from './ui'

/**
 * Searchable bank/entity combobox: banks, wallets, AFPs, brokers, etc.
 * Type to filter, logos for recognition, alphabetical list, plus “other”.
 * Renders inline (not portaled) so it works inside overflowing Sheets.
 */
export function BankPicker({
  value,
  custom,
  onValue,
  onCustom,
}: {
  value: string
  custom: string
  onValue: (bank: string) => void
  onCustom: (name: string) => void
}) {
  const { t } = useTranslation()
  const rootRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')

  const selectedLabel =
    value === '__other' ? custom.trim() || t('accounts.otherBank') : value

  const banks = useMemo(
    () =>
      [...COLOMBIAN_BANKS].sort((a, b) =>
        a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }),
      ),
    [],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return banks
    return banks.filter(
      (bank) =>
        bank.name.toLowerCase().includes(q) ||
        bank.aliases.some((alias) => alias.includes(q)),
    )
  }, [banks, query])

  useEffect(() => {
    if (!open) return
    function onDoc(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpen(false)
        setQuery('')
      }
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  function pick(name: string) {
    onValue(name)
    if (name !== '__other') onCustom('')
    setQuery('')
    setOpen(false)
  }

  return (
    <Field label={t('accounts.bank')}>
      <div ref={rootRef}>
        {!open ? (
          <button
            type="button"
            onClick={() => {
              setQuery('')
              setOpen(true)
            }}
            className="flex min-h-touch w-full items-center gap-2.5 rounded-2xl border border-line bg-[var(--bg-elevated)] px-3 text-left outline-none"
            aria-expanded={false}
            aria-haspopup="listbox"
          >
            {value && value !== '__other' ? (
              <BankMark bank={value} size={28} />
            ) : value === '__other' && custom.trim() ? (
              <BankMark bank={custom} size={28} />
            ) : (
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-dashed border-line text-muted"
                aria-hidden
              >
                ·
              </span>
            )}
            <span className={`min-w-0 flex-1 truncate ${selectedLabel ? 'text-ink' : 'text-muted'}`}>
              {selectedLabel || t('accounts.bankPlaceholder')}
            </span>
            <span className="shrink-0 text-muted" aria-hidden>
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </span>
          </button>
        ) : (
          <div
            className="overflow-hidden rounded-2xl border-2 border-teal bg-[var(--bg-elevated)]"
            role="listbox"
          >
            <div className="border-b border-line p-2">
              <TextInput
                autoFocus
                value={query}
                placeholder={t('accounts.bankSearch')}
                onChange={(e) => setQuery(e.target.value)}
                className="rounded-xl"
              />
            </div>
            <ul className="max-h-56 overflow-y-auto no-scrollbar py-1">
              {filtered.map((bank) => (
                <li key={bank.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={value === bank.name}
                    className={`flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                      value === bank.name ? 'bg-teal-soft text-teal' : 'text-ink'
                    }`}
                    onClick={() => pick(bank.name)}
                  >
                    <BankMark bank={bank.name} size={28} />
                    <span className="min-w-0 truncate">{bank.name}</span>
                  </button>
                </li>
              ))}
              {filtered.length === 0 ? (
                <li className="px-3 py-3 text-sm text-muted">{t('accounts.bankNoResults')}</li>
              ) : null}
              <li className="border-t border-line">
                <button
                  type="button"
                  role="option"
                  aria-selected={value === '__other'}
                  className={`flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm font-medium ${
                    value === '__other' ? 'bg-teal-soft text-teal' : 'text-muted'
                  }`}
                  onClick={() => pick('__other')}
                >
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--bg)] text-xs font-bold"
                    aria-hidden
                  >
                    +
                  </span>
                  {t('accounts.otherBank')}
                </button>
              </li>
            </ul>
          </div>
        )}
      </div>

      {value === '__other' ? (
        <TextInput
          className="mt-2"
          value={custom}
          placeholder={t('accounts.otherBankHint')}
          onChange={(e) => onCustom(e.target.value)}
        />
      ) : null}
    </Field>
  )
}
