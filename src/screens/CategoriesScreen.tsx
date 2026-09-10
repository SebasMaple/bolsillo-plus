import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CategoryIcon, IconColorPickers } from '../components/CategoryIcon'
import { ScreenHeader } from '../components/ScreenHeader'
import { Button, Card, Chip, Empty, Field, Sheet, TextInput } from '../components/ui'
import { saveCategory } from '../data/repo'
import { categoryGroups, childCategories } from '../domain/categories'
import {
  CATEGORY_COLORS,
  isCategoryIcon,
  styleForCategory,
  type CategoryIconId,
} from '../domain/categoryMeta'
import { newId, nowIso } from '../domain/ids'
import type { Category, CategoryKind } from '../domain/types'
import { useEntities } from '../state/AppProvider'

// Tree of main categories with nested subcategories; create, edit, and archive.
export function CategoriesScreen() {
  const { t } = useTranslation()
  const { entities } = useEntities()
  const snapshot = entities
  const [kind, setKind] = useState<CategoryKind>('expense')
  const [formOpen, setFormOpen] = useState(false)
  const [name, setName] = useState('')
  const [icon, setIcon] = useState<CategoryIconId>('other')
  const [color, setColor] = useState(CATEGORY_COLORS[0])
  const [parentId, setParentId] = useState('')
  const [editing, setEditing] = useState<Category | null>(null)
  const formRef = useRef<HTMLDivElement>(null)

  const live = useMemo(
    () => (snapshot?.categories ?? []).filter((c) => !c.archivedAt && c.kind === kind),
    [snapshot?.categories, kind],
  )
  const groups = useMemo(() => categoryGroups(live), [live])
  const parents = useMemo(() => groups.map((g) => g.parent), [groups])

  if (!snapshot?.household) return null
  const householdId = snapshot.household.id

  function resetCreateForm() {
    setFormOpen(false)
    setParentId('')
    setName('')
    setIcon('other')
    setColor(CATEGORY_COLORS[0])
  }

  function openForm(nextParentId = '') {
    setEditing(null)
    setParentId(nextParentId)
    setName('')
    setIcon('other')
    setColor(CATEGORY_COLORS[0])
    setFormOpen(true)
    requestAnimationFrame(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    })
  }

  function switchKind(next: CategoryKind) {
    setKind(next)
    resetCreateForm()
    setEditing(null)
  }

  async function add() {
    if (!name.trim()) return
    const now = nowIso()
    const parent = parentId ? live.find((c) => c.id === parentId) : null
    const resolvedParentId = parent && !parent.parentCategoryId ? parent.id : null
    await saveCategory({
      id: newId(),
      householdId,
      name: name.trim(),
      kind,
      icon,
      color,
      parentCategoryId: resolvedParentId,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    })
    resetCreateForm()
  }

  return (
    <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8">
      <ScreenHeader title={t('categories.title')} />
      <div className="flex gap-2">
        <Chip active={kind === 'expense'} onClick={() => switchKind('expense')}>
          {t('movement.expense')}
        </Chip>
        <Chip active={kind === 'income'} onClick={() => switchKind('income')}>
          {t('movement.income')}
        </Chip>
      </div>

      {groups.length === 0 ? (
        <div className="mt-4">
          <Empty title={t('categories.empty')} />
        </div>
      ) : (
        <div className="mt-4 grid gap-3">
          {groups.map(({ parent, children: subs }) => (
            <CategoryGroupCard
              key={parent.id}
              parent={parent}
              subs={subs}
              onAddSub={() => openForm(parent.id)}
              onEdit={setEditing}
            />
          ))}
        </div>
      )}

      {!formOpen ? (
        <Button className="mt-6 w-full" variant="ghost" onClick={() => openForm()}>
          + {t('categories.add')}
        </Button>
      ) : (
        <Card className="mt-6 grid gap-3">
          <div ref={formRef} className="grid gap-3">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold">
                {parentId ? t('categories.addSub') : t('categories.add')}
              </p>
              <button
                type="button"
                className="text-sm font-semibold text-muted"
                onClick={resetCreateForm}
              >
                {t('common.cancel')}
              </button>
            </div>
            <Field label={t('common.name')}>
              <TextInput
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={parentId ? t('categories.subNameHint') : t('categories.nameHint')}
              />
            </Field>
            <ParentPicker
              parents={parents}
              parentId={parentId}
              onChange={setParentId}
            />
            <IconColorPickers icon={icon} color={color} onIcon={setIcon} onColor={setColor} />
            <Button className="w-full" disabled={!name.trim()} onClick={() => void add()}>
              {parentId ? t('categories.addSub') : t('categories.add')}
            </Button>
          </div>
        </Card>
      )}

      <CategoryEditSheet
        open={Boolean(editing)}
        category={editing}
        live={live}
        onClose={() => setEditing(null)}
      />
    </div>
  )
}

function CategoryGroupCard({
  parent,
  subs,
  onAddSub,
  onEdit,
}: {
  parent: Category
  subs: Category[]
  onAddSub: () => void
  onEdit: (category: Category) => void
}) {
  const { t } = useTranslation()
  const style = styleForCategory(parent)

  return (
    <Card className="overflow-hidden p-0">
      <div className="flex items-center gap-2 p-4">
        <button
          type="button"
          onClick={() => onEdit(parent)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white"
            style={{ background: style.color }}
          >
            <CategoryIcon name={style.icon} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{parent.name}</p>
            <p className="text-xs text-muted">
              {subs.length === 0
                ? t('categories.noSubs')
                : t('categories.subCount', { count: subs.length })}
            </p>
          </div>
          <span className="shrink-0 text-muted" aria-hidden>
            <ChevronRight />
          </span>
        </button>
        <button
          type="button"
          onClick={onAddSub}
          className="shrink-0 rounded-full border border-dashed border-line px-3 py-1.5 text-xs font-semibold text-muted hover:border-teal hover:text-teal"
        >
          + {t('categories.subShort')}
        </button>
      </div>

      {subs.length > 0 ? (
        <ul className="border-t border-line">
          {subs.map((child, i) => {
            const childStyle = styleForCategory(child)
            return (
              <li key={child.id}>
                <button
                  type="button"
                  onClick={() => onEdit(child)}
                  className={`flex w-full items-center gap-3 px-4 py-3 text-left ${
                    i < subs.length - 1 ? 'border-b border-line' : ''
                  }`}
                  style={{
                    background: `color-mix(in srgb, ${style.color} 5%, var(--bg-elevated))`,
                  }}
                >
                  <span
                    className="ml-2 h-8 w-1 shrink-0 rounded-full"
                    style={{ background: childStyle.color }}
                    aria-hidden
                  />
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white"
                    style={{ background: childStyle.color }}
                  >
                    <CategoryIcon name={childStyle.icon} size={14} />
                  </span>
                  <p className="min-w-0 flex-1 truncate text-sm font-medium">{child.name}</p>
                  <span className="shrink-0 text-muted" aria-hidden>
                    <ChevronRight />
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      ) : null}
    </Card>
  )
}

function CategoryEditSheet({
  open,
  category,
  live,
  onClose,
}: {
  open: boolean
  category: Category | null
  live: Category[]
  onClose: () => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [icon, setIcon] = useState<CategoryIconId>('other')
  const [color, setColor] = useState(CATEGORY_COLORS[0])
  const [parentId, setParentId] = useState('')
  const [busy, setBusy] = useState(false)

  const subs = category ? childCategories(live, category.id) : []
  const hasSubs = subs.length > 0
  // Roots with children must stay top-level (one nesting level only).
  const canChangeParent = Boolean(category) && !hasSubs
  const parentOptions = live.filter(
    (c) => !c.parentCategoryId && c.id !== category?.id,
  )

  useEffect(() => {
    if (!open || !category) return
    setName(category.name)
    setIcon(isCategoryIcon(category.icon) ? category.icon : 'other')
    setColor(category.color || CATEGORY_COLORS[0])
    setParentId(category.parentCategoryId ?? '')
    setBusy(false)
  }, [open, category])

  async function save() {
    if (!category || !name.trim() || busy) return
    setBusy(true)
    const resolvedParentId =
      canChangeParent && parentId && parentOptions.some((p) => p.id === parentId)
        ? parentId
        : null
    await saveCategory({
      ...category,
      name: name.trim(),
      icon,
      color,
      parentCategoryId: hasSubs ? null : resolvedParentId,
      updatedAt: nowIso(),
    })
    onClose()
  }

  async function archive() {
    if (!category || busy) return
    const message = hasSubs
      ? t('categories.archiveConfirmWithSubs', { count: subs.length })
      : t('categories.archiveConfirm')
    if (!window.confirm(message)) return
    setBusy(true)
    const now = nowIso()
    await saveCategory({ ...category, archivedAt: now, updatedAt: now })
    for (const child of subs) {
      await saveCategory({ ...child, archivedAt: now, updatedAt: now })
    }
    onClose()
  }

  if (!category) return null

  return (
    <Sheet open={open} title={t('categories.edit')} onClose={onClose}>
      <div className="grid gap-4">
        <Field label={t('common.name')}>
          <TextInput
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>

        {canChangeParent ? (
          <ParentPicker
            parents={parentOptions}
            parentId={parentId}
            onChange={setParentId}
          />
        ) : hasSubs ? (
          <p className="text-sm text-muted">{t('categories.parentLocked')}</p>
        ) : null}

        <IconColorPickers icon={icon} color={color} onIcon={setIcon} onColor={setColor} />

        <Button className="w-full" disabled={!name.trim() || busy} onClick={() => void save()}>
          {t('common.save')}
        </Button>
        <Button
          className="w-full"
          variant="ghost"
          disabled={busy}
          onClick={() => void archive()}
        >
          <span className="text-danger">{t('categories.archive')}</span>
        </Button>
      </div>
    </Sheet>
  )
}

function ParentPicker({
  parents,
  parentId,
  onChange,
}: {
  parents: Category[]
  parentId: string
  onChange: (id: string) => void
}) {
  const { t } = useTranslation()
  return (
    <div className="grid gap-1.5">
      <span className="text-sm font-medium text-muted">{t('categories.parent')}</span>
      <div className="flex flex-wrap gap-2">
        <ParentChip
          label={t('categories.noParentShort')}
          active={!parentId}
          onClick={() => onChange('')}
        />
        {parents.map((p) => {
          const style = styleForCategory(p)
          return (
            <ParentChip
              key={p.id}
              label={p.name}
              active={parentId === p.id}
              color={style.color}
              onClick={() => onChange(p.id)}
            />
          )
        })}
      </div>
    </div>
  )
}

function ParentChip({
  label,
  active,
  color,
  onClick,
}: {
  label: string
  active?: boolean
  color?: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full border px-3 py-1.5 text-sm font-medium"
      style={
        active
          ? color
            ? { background: color, borderColor: color, color: '#fff' }
            : { background: 'var(--teal)', borderColor: 'var(--teal)', color: 'var(--bg)' }
          : { background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink-muted)' }
      }
    >
      {label}
    </button>
  )
}

function ChevronRight() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M9 6l6 6-6 6" />
    </svg>
  )
}
