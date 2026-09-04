import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IconColorPickers, CategoryIcon } from '../components/CategoryIcon'
import { ScreenHeader } from '../components/ScreenHeader'
import { Button, Card, Chip, Empty, Field, TextInput } from '../components/ui'
import { saveCategory } from '../data/repo'
import { CATEGORY_COLORS, CATEGORY_ICONS, styleForCategory } from '../domain/categoryMeta'
import { newId, nowIso } from '../domain/ids'
import { sortByName } from '../domain/sort'
import type { CategoryKind } from '../domain/types'
import { useApp } from '../state/AppProvider'

// Lets the household manage custom categories and preview their icon/color styling.
export function CategoriesScreen() {
  const { t } = useTranslation()
  const { snapshot } = useApp()
  const [kind, setKind] = useState<CategoryKind>('expense')
  const [name, setName] = useState('')
  const [icon, setIcon] = useState<(typeof CATEGORY_ICONS)[number]>('other')
  const [color, setColor] = useState(CATEGORY_COLORS[0])

  const rows = useMemo(
    () =>
      sortByName(
        (snapshot?.categories ?? []).filter((c) => !c.archivedAt && c.kind === kind),
      ),
    [snapshot?.categories, kind],
  )

  if (!snapshot?.household) return null
  const householdId = snapshot.household.id

  // Persists a new category so it becomes available in the movement sheet immediately.
  async function add() {
    if (!name.trim()) return
    const now = nowIso()
    await saveCategory({
      id: newId(),
      householdId,
      name: name.trim(),
      kind,
      icon,
      color,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    })
    setName('')
  }

  return (
    <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8">
      <ScreenHeader title={t('categories.title')} />
      <div className="flex gap-2">
        <Chip active={kind === 'expense'} onClick={() => setKind('expense')}>
          {t('movement.expense')}
        </Chip>
        <Chip active={kind === 'income'} onClick={() => setKind('income')}>
          {t('movement.income')}
        </Chip>
      </div>
      {rows.length === 0 ? (
        <div className="mt-4">
          <Empty title={t('categories.empty')} />
        </div>
      ) : (
        <div className="mt-4 grid gap-2">
          {rows.map((category) => {
            const style = styleForCategory(category)
            return (
              <Card key={category.id} className="flex items-center gap-3">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-full text-white"
                  style={{ background: style.color }}
                >
                  <CategoryIcon name={style.icon} />
                </span>
                <p className="font-semibold">{category.name}</p>
              </Card>
            )
          })}
        </div>
      )}
      <Card className="mt-6 grid gap-3">
        <p className="font-semibold">{t('categories.add')}</p>
        <Field label={t('common.name')}>
          <TextInput value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <IconColorPickers icon={icon} color={color} onIcon={setIcon} onColor={setColor} />
        <Button className="w-full" disabled={!name.trim()} onClick={() => void add()}>
          {t('categories.add')}
        </Button>
      </Card>
    </div>
  )
}
