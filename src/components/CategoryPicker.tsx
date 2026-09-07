import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { saveCategory } from '../data/repo'
import { categoryGroups, categoryPathLabel } from '../domain/categories'
import { CATEGORY_COLORS, CATEGORY_ICONS, styleForCategory } from '../domain/categoryMeta'
import { newId, nowIso } from '../domain/ids'
import type { Category, CategoryKind } from '../domain/types'
import { CategoryIcon, IconColorPickers } from './CategoryIcon'
import { Button, Field, TextInput } from './ui'

type Selectable = {
  id: string
  /** Full label for search + list, e.g. "Alimentación · Mercado". */
  label: string
  category: Category
  parentName: string | null
}

function buildSelectables(categories: Category[]): Selectable[] {
  const items: Selectable[] = []
  for (const { parent, children } of categoryGroups(categories)) {
    if (children.length === 0) {
      items.push({ id: parent.id, label: parent.name, category: parent, parentName: null })
      continue
    }
    items.push({
      id: parent.id,
      label: parent.name,
      category: parent,
      parentName: null,
    })
    for (const child of children) {
      items.push({
        id: child.id,
        label: `${parent.name} · ${child.name}`,
        category: child,
        parentName: parent.name,
      })
    }
  }
  return items
}

/**
 * Bank-style category combobox: collapsed when selected, searchable list when
 * choosing. Create is only offered while nothing is selected.
 */
export function CategoryPicker({
  categories,
  value,
  onChange,
  kind,
  householdId,
  readOnly,
}: {
  categories: Category[]
  value: string | null
  onChange: (id: string | null) => void
  kind: CategoryKind
  householdId: string
  readOnly?: boolean
}) {
  const { t } = useTranslation()
  const rootRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(!value)
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  /** Only focus search after the user opens the picker — not on first paint. */
  const [focusSearch, setFocusSearch] = useState(false)

  const selectables = useMemo(() => buildSelectables(categories), [categories])
  const selected = categories.find((c) => c.id === value)
  const selectedLabel = categoryPathLabel(selected, categories)
  const parents = useMemo(() => categoryGroups(categories).map((g) => g.parent), [categories])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return selectables
    return selectables.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.category.name.toLowerCase().includes(q) ||
        (item.parentName?.toLowerCase().includes(q) ?? false),
    )
  }, [selectables, query])

  // Keep open when nothing is selected; collapse once a value exists.
  useEffect(() => {
    if (!value) {
      setOpen(true)
      return
    }
    setOpen(false)
    setAdding(false)
    setQuery('')
  }, [value])

  useEffect(() => {
    if (!open || readOnly) return
    function onDoc(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) {
        if (value) {
          setOpen(false)
          setQuery('')
          setAdding(false)
        }
      }
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open, value, readOnly])

  function pick(id: string) {
    onChange(id)
    setQuery('')
    setAdding(false)
    setOpen(false)
    setFocusSearch(false)
  }

  function clear() {
    onChange(null)
    setQuery('')
    setAdding(false)
    setOpen(true)
    setFocusSearch(true)
  }

  if (readOnly) {
    return (
      <SelectedRow
        category={selected}
        label={selectedLabel}
        onClick={undefined}
        onClear={undefined}
      />
    )
  }

  return (
    <div ref={rootRef} className="grid gap-2">
      {value && selected && !open ? (
        <SelectedRow
          category={selected}
          label={selectedLabel}
          onClick={() => {
            setQuery('')
            setFocusSearch(true)
            setOpen(true)
          }}
          onClear={clear}
        />
      ) : (
        <div
          className="overflow-hidden rounded-2xl border border-line bg-[var(--bg-elevated)]"
          role="listbox"
        >
          <div className="border-b border-line p-2">
            <TextInput
              autoFocus={focusSearch}
              value={query}
              placeholder={t('categories.search')}
              onChange={(e) => setQuery(e.target.value)}
              className="rounded-xl"
            />
          </div>
          <ul className="max-h-56 overflow-y-auto no-scrollbar py-1">
            {filtered.map((item) => {
              const { icon, color } = styleForCategory(item.category)
              const active = value === item.id
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    className={`flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                      active ? 'bg-teal-soft text-teal' : 'text-ink'
                    }`}
                    onClick={() => pick(item.id)}
                  >
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white"
                      style={{ background: color }}
                    >
                      <CategoryIcon name={icon} size={14} />
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {item.parentName ? (
                        <>
                          <span className="text-muted">{item.parentName} · </span>
                          {item.category.name}
                        </>
                      ) : (
                        item.category.name
                      )}
                    </span>
                  </button>
                </li>
              )
            })}
            {filtered.length === 0 ? (
              <li className="px-3 py-3 text-sm text-muted">{t('categories.noResults')}</li>
            ) : null}
            {!value ? (
              <li className="border-t border-line">
                <button
                  type="button"
                  role="option"
                  className={`flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm font-medium ${
                    adding ? 'bg-teal-soft text-teal' : 'text-muted'
                  }`}
                  onClick={() => setAdding((v) => !v)}
                >
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--bg)] text-xs font-bold"
                    aria-hidden
                  >
                    {adding ? '×' : '+'}
                  </span>
                  {t('movement.addCategory')}
                </button>
              </li>
            ) : null}
          </ul>
        </div>
      )}

      {adding && !value ? (
        <AddCategoryForm
          householdId={householdId}
          kind={kind}
          parents={parents}
          onCreated={(id) => {
            onChange(id)
            setAdding(false)
            setOpen(false)
            setQuery('')
          }}
        />
      ) : null}
    </div>
  )
}

function SelectedRow({
  category,
  label,
  onClick,
  onClear,
}: {
  category: Category | undefined
  label: string | null
  onClick?: () => void
  onClear?: () => void
}) {
  const { t } = useTranslation()
  const style = category ? styleForCategory(category) : null

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={onClick}
        disabled={!onClick}
        className="flex min-h-touch min-w-0 flex-1 items-center gap-2.5 rounded-2xl border border-line bg-[var(--bg-elevated)] px-3 text-left outline-none disabled:opacity-90"
        aria-expanded={false}
        aria-haspopup="listbox"
      >
        {style ? (
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white"
            style={{ background: style.color }}
          >
            <CategoryIcon name={style.icon} size={14} />
          </span>
        ) : (
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-dashed border-line text-muted"
            aria-hidden
          >
            ·
          </span>
        )}
        <span className={`min-w-0 flex-1 truncate ${label ? 'font-medium text-ink' : 'text-muted'}`}>
          {label || t('categories.placeholder')}
        </span>
        {onClick ? (
          <span className="shrink-0 text-muted" aria-hidden>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </span>
        ) : null}
      </button>
      {onClear ? (
        <button
          type="button"
          onClick={onClear}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-line text-muted hover:text-ink"
          aria-label={t('categories.clear')}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      ) : null}
    </div>
  )
}

function AddCategoryForm({
  householdId,
  kind,
  parents,
  onCreated,
}: {
  householdId: string
  kind: CategoryKind
  parents: Category[]
  onCreated: (id: string) => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [icon, setIcon] = useState<(typeof CATEGORY_ICONS)[number]>(
    kind === 'income' ? 'salary' : 'other',
  )
  const [color, setColor] = useState(CATEGORY_COLORS[0])
  const [parentId, setParentId] = useState('')
  const [busy, setBusy] = useState(false)

  async function save() {
    if (!name.trim() || busy) return
    setBusy(true)
    const now = nowIso()
    const category: Category = {
      id: newId(),
      householdId,
      name: name.trim(),
      kind,
      icon,
      color,
      parentCategoryId: parentId || null,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    }
    await saveCategory(category)
    onCreated(category.id)
  }

  return (
    <div className="grid gap-3 rounded-2xl border border-line bg-[var(--bg-elevated)] p-4">
      <Field label={t('common.name')}>
        <TextInput autoFocus value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      {parents.length > 0 ? (
        <div className="grid gap-1.5">
          <span className="text-sm font-medium text-muted">{t('categories.parent')}</span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setParentId('')}
              className={`rounded-full border px-3 py-1.5 text-sm font-medium ${
                !parentId
                  ? 'border-teal bg-teal text-[var(--bg)]'
                  : 'border-line bg-[var(--bg)] text-muted'
              }`}
            >
              {t('categories.noParentShort')}
            </button>
            {parents.map((p) => {
              const { color: c } = styleForCategory(p)
              const active = parentId === p.id
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setParentId(p.id)}
                  className="rounded-full border px-3 py-1.5 text-sm font-medium"
                  style={
                    active
                      ? { background: c, borderColor: c, color: '#fff' }
                      : { background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink-muted)' }
                  }
                >
                  {p.name}
                </button>
              )
            })}
          </div>
        </div>
      ) : null}
      <IconColorPickers icon={icon} color={color} onIcon={setIcon} onColor={setColor} />
      <Button className="w-full" disabled={!name.trim() || busy} onClick={() => void save()}>
        {parentId ? t('categories.addSub') : t('movement.saveCategory')}
      </Button>
    </div>
  )
}
