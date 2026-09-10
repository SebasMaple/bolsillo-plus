import { useTranslation } from 'react-i18next'
import { Button, Chip, Field, Sheet } from './ui'
import { emptyMonthFilters, type MonthFilters } from '../domain/monthAnalytics'

/** Bottom sheet for month list filters (account, card, pocket, category, …). */
export function MonthFilterSheet({
  open,
  onClose,
  filters,
  onChange,
  accounts,
  cards,
  pockets,
  categories,
  companies,
  who,
}: {
  open: boolean
  onClose: () => void
  filters: MonthFilters
  onChange: (f: MonthFilters) => void
  accounts: [string, string][]
  cards: [string, string][]
  pockets: [string, string][]
  categories: [string, string][]
  companies: [string, string][]
  who: [string, string][]
}) {
  const { t } = useTranslation()

  function setField<K extends keyof MonthFilters>(key: K, value: MonthFilters[K]) {
    onChange({ ...filters, [key]: value })
  }

  return (
    <Sheet open={open} title={t('month.filters')} onClose={onClose}>
      <div className="grid gap-5 pb-2">
        <ChipRow
          label={t('movement.account')}
          value={filters.accountId}
          options={accounts}
          onChange={(v) => setField('accountId', v)}
        />
        <ChipRow
          label={t('movement.card')}
          value={filters.cardId}
          options={cards}
          onChange={(v) => setField('cardId', v)}
        />
        <ChipRow
          label={t('movement.pocketLabel')}
          value={filters.pocketId}
          options={pockets}
          onChange={(v) => setField('pocketId', v)}
        />
        <ChipRow
          label={t('movement.category')}
          value={filters.categoryId}
          options={categories}
          onChange={(v) => setField('categoryId', v)}
        />
        <ChipRow
          label={t('month.filterCompany')}
          value={filters.companyId}
          options={companies}
          onChange={(v) => setField('companyId', v)}
        />
        <ChipRow
          label={t('month.who')}
          value={filters.who}
          options={who}
          onChange={(v) => setField('who', v)}
        />

        <div className="grid grid-cols-2 gap-2 pt-1">
          <Button
            variant="ghost"
            onClick={() => {
              onChange(emptyMonthFilters())
            }}
          >
            {t('month.clearFilters')}
          </Button>
          <Button variant="primary" onClick={onClose}>
            {t('common.ok')}
          </Button>
        </div>
      </div>
    </Sheet>
  )
}

function ChipRow({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: [string, string][]
  onChange: (v: string) => void
}) {
  const { t } = useTranslation()
  if (options.length === 0) return null
  return (
    <Field label={label}>
      <div className="flex flex-wrap gap-2">
        <Chip active={!value} onClick={() => onChange('')}>
          {t('month.all')}
        </Chip>
        {options.map(([id, name]) => (
          <Chip key={id} active={value === id} onClick={() => onChange(id)}>
            {name}
          </Chip>
        ))}
      </div>
    </Field>
  )
}
