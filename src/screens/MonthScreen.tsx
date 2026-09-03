import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Card, Empty } from '../components/ui'
import { saveMovement } from '../data/repo'
import { nowIso } from '../domain/ids'
import { formatCop } from '../domain/money'
import { addMonths, inMonth, monthKey, zonedYmd } from '../domain/periods'
import { useApp } from '../state/AppProvider'

// Timeline view for one month, with filters and the ability to void incorrect movements.
export function MonthScreen() {
  const { t, i18n } = useTranslation()
  const { snapshot } = useApp()
  const [month, setMonth] = useState(monthKey(zonedYmd()))
  const [accountId, setAccountId] = useState('')
  const [cardId, setCardId] = useState('')
  const [pocketId, setPocketId] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [who, setWho] = useState('')

  // Recomputes the visible movement list when the month or filters change.
  const rows = useMemo(() => {
    if (!snapshot) return []
    return snapshot.movements
      .filter((m) => inMonth(m.occurredOn, month))
      .filter((m) => !accountId || m.accountId === accountId || m.toAccountId === accountId)
      .filter((m) => !cardId || m.cardId === cardId)
      .filter((m) => !pocketId || m.pocketId === pocketId)
      .filter((m) => !categoryId || m.categoryId === categoryId)
      .filter((m) => !who || m.createdBy === who)
      .sort((a, b) => b.occurredOn.localeCompare(a.occurredOn) || b.createdAt.localeCompare(a.createdAt))
  }, [snapshot, month, accountId, cardId, pocketId, categoryId, who])

  if (!snapshot?.household) return null

  const label = new Intl.DateTimeFormat(i18n.language, {
    month: 'long',
    year: 'numeric',
    timeZone: snapshot.household.timezone,
  }).format(new Date(`${month}-02T12:00:00Z`))

  return (
    <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8">
      <div className="mb-4 flex items-center justify-between">
        <button type="button" className="min-h-touch px-2" onClick={() => setMonth(addMonths(month, -1))}>
          ‹
        </button>
        <h1 className="font-serif text-2xl capitalize">{label}</h1>
        <button type="button" className="min-h-touch px-2" onClick={() => setMonth(addMonths(month, 1))}>
          ›
        </button>
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Filter
          label={t('movement.account')}
          value={accountId}
          onChange={setAccountId}
          options={snapshot.accounts.filter((a) => !a.archivedAt).map((a) => [a.id, a.name])}
        />
        <Filter
          label={t('movement.card')}
          value={cardId}
          onChange={setCardId}
          options={snapshot.cards.filter((c) => !c.archivedAt).map((c) => [c.id, c.name])}
        />
        <Filter
          label={t('movement.pocketLabel')}
          value={pocketId}
          onChange={setPocketId}
          options={snapshot.pockets.filter((p) => !p.archivedAt).map((p) => [p.id, p.name])}
        />
        <Filter
          label={t('movement.category')}
          value={categoryId}
          onChange={setCategoryId}
          options={snapshot.categories.filter((c) => !c.archivedAt).map((c) => [c.id, c.name])}
        />
        <Filter
          label={t('month.who')}
          value={who}
          onChange={setWho}
          options={snapshot.memberships.map((m) => [m.userId, m.displayName])}
        />
      </div>
      {rows.length === 0 ? (
        <Empty title={t('month.empty')} />
      ) : (
        <div className="grid gap-2">
          {rows.map((movement) => {
            const category = snapshot.categories.find((c) => c.id === movement.categoryId)
            const account = snapshot.accounts.find((a) => a.id === movement.accountId)
            const whoName = snapshot.memberships.find((m) => m.userId === movement.createdBy)?.displayName
            return (
              <Card key={movement.id} className={movement.voidedAt ? 'opacity-50' : ''}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">
                      {category?.name ?? account?.name ?? movement.type}
                      {movement.voidedAt ? ` · ${t('month.voided')}` : ''}
                    </p>
                    <p className="text-sm text-muted">
                      {movement.occurredOn}
                      {whoName ? ` · ${whoName}` : ''}
                      {movement.description ? ` · ${movement.description}` : ''}
                    </p>
                  </div>
                  <span className="font-serif">
                    {movement.type === 'income' ? '+' : movement.type === 'expense' ? '−' : ''}
                    {formatCop(movement.amount)}
                  </span>
                </div>
                {!movement.voidedAt ? (
                  <button
                    type="button"
                    className="mt-2 text-sm text-danger"
                    onClick={() => {
                      if (!window.confirm(t('month.voidConfirm'))) return
                      void saveMovement({
                        ...movement,
                        voidedAt: nowIso(),
                        updatedAt: nowIso(),
                      })
                    }}
                  >
                    {t('month.void')}
                  </button>
                ) : null}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}

// Compact filter select used across the month screen toolbar.
function Filter({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  options: [string, string][]
}) {
  const { t } = useTranslation()
  return (
    <label className="text-xs text-muted">
      {label}
      <select
        className="ml-1 min-h-touch rounded-full border border-line bg-elevated px-2 text-sm text-ink"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{t('month.all')}</option>
        {options.map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  )
}
