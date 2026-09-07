import type { Category, CategoryKind, Locale } from './types'
import { colorForName, type CategoryIconId } from './categoryMeta'
import { newId, nowIso } from './ids'

type SeedRow = {
  kind: CategoryKind
  name: string
  icon: CategoryIconId
  /** Parent category name in the same locale seed list. */
  parent?: string
}

const SEED: Record<Locale, SeedRow[]> = {
  es: [
    { kind: 'expense', name: 'Alimentación', icon: 'food' },
    { kind: 'expense', name: 'Mercado', icon: 'cart', parent: 'Alimentación' },
    { kind: 'expense', name: 'Restaurante', icon: 'food', parent: 'Alimentación' },
    { kind: 'expense', name: 'Transporte', icon: 'transport' },
    { kind: 'expense', name: 'Servicios', icon: 'utilities' },
    { kind: 'expense', name: 'Salud', icon: 'health' },
    { kind: 'expense', name: 'Vivienda', icon: 'housing' },
    { kind: 'expense', name: 'Educación', icon: 'education' },
    { kind: 'expense', name: 'Ocio', icon: 'leisure' },
    { kind: 'expense', name: 'Ropa', icon: 'clothes' },
    { kind: 'expense', name: 'Casa', icon: 'home' },
    { kind: 'expense', name: 'Otros', icon: 'other' },
    { kind: 'income', name: 'Salario', icon: 'salary' },
    { kind: 'income', name: 'Transferencia', icon: 'transfer' },
    { kind: 'income', name: 'Otros ingresos', icon: 'other' },
  ],
  en: [
    { kind: 'expense', name: 'Food', icon: 'food' },
    { kind: 'expense', name: 'Groceries', icon: 'cart', parent: 'Food' },
    { kind: 'expense', name: 'Restaurants', icon: 'food', parent: 'Food' },
    { kind: 'expense', name: 'Transport', icon: 'transport' },
    { kind: 'expense', name: 'Utilities', icon: 'utilities' },
    { kind: 'expense', name: 'Health', icon: 'health' },
    { kind: 'expense', name: 'Housing', icon: 'housing' },
    { kind: 'expense', name: 'Education', icon: 'education' },
    { kind: 'expense', name: 'Leisure', icon: 'leisure' },
    { kind: 'expense', name: 'Clothes', icon: 'clothes' },
    { kind: 'expense', name: 'Home', icon: 'home' },
    { kind: 'expense', name: 'Other', icon: 'other' },
    { kind: 'income', name: 'Salary', icon: 'salary' },
    { kind: 'income', name: 'Transfer', icon: 'transfer' },
    { kind: 'income', name: 'Other income', icon: 'other' },
  ],
}

export function seedCategories(householdId: string, locale: Locale): Category[] {
  const now = nowIso()
  const rows = SEED[locale]
  const byName = new Map<string, string>()

  // Parents first so children can resolve parentCategoryId.
  const ordered = [
    ...rows.filter((r) => !r.parent),
    ...rows.filter((r) => r.parent),
  ]

  const categories: Category[] = ordered.map((row) => {
    const id = newId()
    byName.set(row.name, id)
    return {
      id,
      householdId,
      name: row.name,
      kind: row.kind,
      icon: row.icon,
      color: colorForName(row.name, row.kind),
      parentCategoryId: row.parent ? (byName.get(row.parent) ?? null) : null,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    }
  })

  return categories.sort((a, b) => {
    const aKey = a.parentCategoryId
      ? `${byNameName(categories, a.parentCategoryId)}/${a.name}`
      : a.name
    const bKey = b.parentCategoryId
      ? `${byNameName(categories, b.parentCategoryId)}/${b.name}`
      : b.name
    return aKey.localeCompare(bKey, locale, { sensitivity: 'base' })
  })
}

function byNameName(categories: Category[], id: string): string {
  return categories.find((c) => c.id === id)?.name ?? ''
}
