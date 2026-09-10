import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { DetailChevron } from '../components/DetailChevron'
import { ScreenHeader } from '../components/ScreenHeader'
import { Button, Card, Field, SectionEmpty, Sheet, Skeleton, TextInput } from '../components/ui'
import { saveCompany } from '../data/repo'
import { newId, nowIso } from '../domain/ids'
import type { Company } from '../domain/types'
import { useCompanyMovementCounts } from '../lib/useScopedMovements'
import { useEntities } from '../state/AppProvider'

/** Friendly companies used to tag movements for tax tracking. */
export function CompaniesScreen() {
  const { t } = useTranslation()
  const { entities } = useEntities()
  const movementCountByCompany = useCompanyMovementCounts()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Company | null>(null)

  if (!entities?.household) return null
  const companies = entities.companies.filter((c) => !c.archivedAt)

  function openCreate() {
    setEditing(null)
    setOpen(true)
  }

  return (
    <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8">
      <ScreenHeader
        title={t('companies.title')}
        action={<Button onClick={openCreate}>{t('companies.add')}</Button>}
      />
      <p className="mt-1 text-sm text-muted">{t('companies.subtitle')}</p>

      {movementCountByCompany === undefined ? (
        <div className="mt-4 grid gap-3" aria-busy="true">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : companies.length === 0 ? (
        <SectionEmpty
          className="mt-4"
          body={t('companies.empty')}
          actionLabel={t('companies.add')}
          onAction={openCreate}
        />
      ) : (
        <div className="mt-4 grid gap-3">
          {companies.map((company) => {
            const count = movementCountByCompany.get(company.id) ?? 0
            return (
              <Card key={company.id} className="p-0 overflow-hidden">
                <Link
                  to={`/companies/${company.id}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 transition active:scale-[0.99]"
                >
                  <div className="min-w-0">
                    <p className="font-semibold">{company.name}</p>
                    <p className="mt-0.5 text-sm text-muted">
                      {company.taxId
                        ? `${t('companies.taxId')}: ${company.taxId}`
                        : t('companies.noTaxId')}
                      {' · '}
                      {t('companies.movementCount', { count })}
                    </p>
                  </div>
                  <DetailChevron />
                </Link>
                <div className="border-t border-line px-4 py-2">
                  <button
                    type="button"
                    className="text-sm font-semibold text-teal"
                    onClick={() => {
                      setEditing(company)
                      setOpen(true)
                    }}
                  >
                    {t('companies.edit')}
                  </button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <CompanyForm
        open={open}
        householdId={entities.household.id}
        existing={editing}
        onClose={() => {
          setOpen(false)
          setEditing(null)
        }}
      />
    </div>
  )
}

function CompanyForm({
  open,
  householdId,
  existing,
  onClose,
}: {
  open: boolean
  householdId: string
  existing: Company | null
  onClose: () => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [taxId, setTaxId] = useState('')
  const existingId = existing?.id ?? null

  useEffect(() => {
    if (!open) return
    if (existing) {
      setName(existing.name)
      setTaxId(existing.taxId ?? '')
    } else {
      setName('')
      setTaxId('')
    }
  }, [open, existingId, existing])

  async function save() {
    if (!name.trim()) return
    const now = nowIso()
    const row: Company = existing
      ? {
          ...existing,
          name: name.trim(),
          taxId: taxId.trim() || null,
          updatedAt: now,
        }
      : {
          id: newId(),
          householdId,
          name: name.trim(),
          taxId: taxId.trim() || null,
          archivedAt: null,
          createdAt: now,
          updatedAt: now,
        }
    await saveCompany(row)
    onClose()
  }

  async function archive() {
    if (!existing) return
    const now = nowIso()
    await saveCompany({
      ...existing,
      archivedAt: now,
      updatedAt: now,
    })
    onClose()
  }

  return (
    <Sheet
      open={open}
      title={existing ? t('companies.edit') : t('companies.add')}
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
          <TextInput
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('companies.nameHint')}
          />
        </Field>
        <Field label={t('companies.taxIdOptional')}>
          <TextInput
            value={taxId}
            onChange={(e) => setTaxId(e.target.value)}
            placeholder={t('companies.taxIdHint')}
          />
        </Field>
        <Button className="w-full" type="submit">
          {t('common.save')}
        </Button>
        {existing ? (
          <Button className="w-full" variant="danger" type="button" onClick={() => void archive()}>
            {t('companies.archive')}
          </Button>
        ) : null}
      </form>
    </Sheet>
  )
}
