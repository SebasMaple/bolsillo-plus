import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { OwnerPicker } from '../components/OwnerPicker'
import { ScreenHeader } from '../components/ScreenHeader'
import { Amount, Button, Card, Chip, Field, MoneyInput, SectionEmpty, Sheet, TextInput } from '../components/ui'
import { saveProperty } from '../data/repo'
import { newId, nowIso } from '../domain/ids'
import { parseDigits } from '../domain/money'
import {
  PROPERTY_KINDS,
  type Membership,
  type Property,
  type PropertyKind,
} from '../domain/types'
import { useEntities } from '../state/AppProvider'

/** Household property (cars, houses, land) that can feed net worth. */
export function PropertyScreen() {
  const { t } = useTranslation()
  const { entities } = useEntities()
  const snapshot = entities
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Property | null>(null)

  if (!snapshot?.household) return null
  const properties = snapshot.properties.filter((p) => !p.archivedAt)

  function openCreate() {
    setEditing(null)
    setOpen(true)
  }

  function openEdit(property: Property) {
    setEditing(property)
    setOpen(true)
  }

  return (
    <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8">
      <ScreenHeader
        title={t('property.title')}
        action={<Button onClick={openCreate}>{t('property.add')}</Button>}
      />
      <p className="mt-1 text-sm text-muted">{t('property.subtitle')}</p>

      {properties.length === 0 ? (
        <SectionEmpty
          className="mt-4"
          body={t('property.empty')}
          actionLabel={t('property.add')}
          onAction={openCreate}
        />
      ) : (
        <div className="mt-4 grid gap-3">
          {properties.map((property) => {
            const owner = property.ownerUserId
              ? snapshot.memberships.find((m) => m.userId === property.ownerUserId)
              : null
            return (
              <button
                key={property.id}
                type="button"
                onClick={() => openEdit(property)}
                className="w-full text-left"
              >
                <Card className="transition active:scale-[0.98]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold">{property.name}</p>
                      <p className="mt-0.5 text-sm text-muted">
                        {t(`property.kinds.${property.kind}`)}
                        {owner
                          ? ` · ${owner.friendlyName || owner.displayName}`
                          : ` · ${t('accounts.ownerShared')}`}
                      </p>
                    </div>
                    <Amount value={property.value} className="shrink-0 text-xl" />
                  </div>
                </Card>
              </button>
            )
          })}
        </div>
      )}

      <PropertyForm
        open={open}
        householdId={snapshot.household.id}
        memberships={snapshot.memberships}
        existing={editing}
        onClose={() => {
          setOpen(false)
          setEditing(null)
        }}
      />
    </div>
  )
}

function PropertyForm({
  open,
  householdId,
  memberships,
  existing,
  onClose,
}: {
  open: boolean
  householdId: string
  memberships: Membership[]
  existing: Property | null
  onClose: () => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [kind, setKind] = useState<PropertyKind>('car')
  const [valueDigits, setValueDigits] = useState('')
  const [ownerUserId, setOwnerUserId] = useState<string | null>(null)
  const existingId = existing?.id ?? null

  useEffect(() => {
    if (!open) return
    if (existing) {
      setName(existing.name)
      setKind(existing.kind)
      setValueDigits(String(existing.value || ''))
      setOwnerUserId(existing.ownerUserId)
    } else {
      setName('')
      setKind('car')
      setValueDigits('')
      setOwnerUserId(null)
    }
  }, [open, existingId, existing])

  async function save() {
    if (!name.trim()) return
    const value = parseDigits(valueDigits)
    if (!Number.isInteger(value) || value < 0) return
    const now = nowIso()
    const row: Property = existing
      ? {
          ...existing,
          name: name.trim(),
          kind,
          value,
          ownerUserId,
          updatedAt: now,
        }
      : {
          id: newId(),
          householdId,
          name: name.trim(),
          kind,
          value,
          ownerUserId,
          archivedAt: null,
          createdAt: now,
          updatedAt: now,
        }
    await saveProperty(row)
    onClose()
  }

  async function archive() {
    if (!existing) return
    const now = nowIso()
    await saveProperty({
      ...existing,
      archivedAt: now,
      updatedAt: now,
    })
    onClose()
  }

  return (
    <Sheet
      open={open}
      title={existing ? t('property.edit') : t('property.add')}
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
            placeholder={t('property.nameHint')}
          />
        </Field>

        <div>
          <p className="mb-1.5 text-sm font-medium text-muted">{t('property.kind')}</p>
          <div className="flex flex-wrap gap-2">
            {PROPERTY_KINDS.map((k) => (
              <Chip key={k} active={kind === k} onClick={() => setKind(k)}>
                {t(`property.kinds.${k}`)}
              </Chip>
            ))}
          </div>
        </div>

        <Field label={t('property.value')}>
          <MoneyInput value={valueDigits} onChange={setValueDigits} placeholder="$0" />
        </Field>

        <OwnerPicker
          value={ownerUserId}
          memberships={memberships}
          onChange={setOwnerUserId}
        />

        <Button className="w-full" type="submit">
          {t('common.save')}
        </Button>
        {existing ? (
          <Button className="w-full" variant="danger" type="button" onClick={() => void archive()}>
            {t('property.archive')}
          </Button>
        ) : null}
      </form>
    </Sheet>
  )
}
