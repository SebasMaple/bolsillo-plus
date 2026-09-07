import { useTranslation } from 'react-i18next'
import { Chip } from './ui'
import type { AccountPeriodId } from '../domain/accountHistory'
import { ACCOUNT_PERIODS } from '../domain/accountHistory'

/** Horizontal period chips for account/card detail — “All” first so the filter is obvious. */
export function PeriodFilter({
  value,
  onChange,
  periods = ACCOUNT_PERIODS,
}: {
  value: AccountPeriodId
  onChange: (id: AccountPeriodId) => void
  periods?: readonly AccountPeriodId[]
}) {
  const { t } = useTranslation()

  return (
    <div className="mb-5">
      <div className="mb-2 flex items-center gap-1.5">
        <FilterGlyph />
        <p className="text-sm font-semibold">{t('accounts.periodFilter')}</p>
      </div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 no-scrollbar">
        {periods.map((id) => (
          <Chip key={id} active={value === id} onClick={() => onChange(id)}>
            {t(`accounts.periods.${id}`)}
          </Chip>
        ))}
      </div>
    </div>
  )
}

function FilterGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden className="text-teal">
      <path
        d="M4 6h16M7 12h10M10 18h4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}
