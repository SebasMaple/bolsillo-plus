import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { MovementDayGroups } from '../components/MovementDayGroups'
import { MovementRow } from '../components/MovementRow'
import { ScreenHeader } from '../components/ScreenHeader'
import { Amount, Card, Empty } from '../components/ui'
import { isLive } from '../domain/balances'
import { useMovementSheet } from '../state/movementSheet'
import { useApp } from '../state/AppProvider'

/** Movements tagged to one friendly company. */
export function CompanyDetailScreen() {
  const { t } = useTranslation()
  const { companyId } = useParams<{ companyId: string }>()
  const { snapshot } = useApp()
  const { openEdit } = useMovementSheet()

  const company = snapshot?.companies.find((c) => c.id === companyId)

  const movements = useMemo(() => {
    if (!snapshot || !companyId) return []
    return snapshot.movements
      .filter((m) => isLive(m) && m.companyId === companyId)
      .sort(
        (a, b) =>
          b.occurredOn.localeCompare(a.occurredOn) || b.createdAt.localeCompare(a.createdAt),
      )
  }, [snapshot, companyId])

  const totals = useMemo(() => {
    let expense = 0
    let income = 0
    for (const m of movements) {
      if (m.type === 'expense') expense += m.amount
      if (m.type === 'income') income += m.amount
    }
    return { expense, income }
  }, [movements])

  if (!snapshot?.household || !company) {
    return (
      <div className="px-4 pb-8 pt-6">
        <ScreenHeader title={t('companies.title')} fallback="/companies" back />
        <Empty title={t('companies.notFound')} body={t('companies.notFoundHint')} />
        <div className="mt-4 text-center">
          <Link to="/companies" className="text-sm font-semibold text-teal">
            {t('companies.backToList')}
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8">
      <ScreenHeader title={company.name} fallback="/companies" back />
      {company.taxId ? (
        <p className="mt-1 text-sm text-muted">
          {t('companies.taxId')}: {company.taxId}
        </p>
      ) : (
        <p className="mt-1 text-sm text-muted">{t('companies.subtitle')}</p>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3">
        <Card>
          <p className="text-xs text-muted">{t('movement.expense')}</p>
          <Amount value={totals.expense} className="mt-1 block text-xl text-danger" />
        </Card>
        <Card>
          <p className="text-xs text-muted">{t('movement.income')}</p>
          <Amount value={totals.income} className="mt-1 block text-xl text-ok" />
        </Card>
      </div>

      <h2 className="mt-6 font-semibold">{t('companies.movements')}</h2>
      {movements.length === 0 ? (
        <div className="mt-3">
          <Empty
            title={t('companies.noMovements')}
            body={t('companies.noMovementsHint')}
          />
        </div>
      ) : (
        <div className="mt-3">
          <MovementDayGroups
            movements={movements}
            renderRow={(movement) => (
              <MovementRow
                key={movement.id}
                movement={movement}
                snapshot={snapshot}
                onClick={() => openEdit(movement)}
              />
            )}
          />
        </div>
      )}
    </div>
  )
}
