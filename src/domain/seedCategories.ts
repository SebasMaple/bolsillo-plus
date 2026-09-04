import type { Category, CategoryKind, Locale } from './types'
import { colorForName, type CategoryIconId } from './categoryMeta'
import { newId, nowIso } from './ids'

const SEED: Record<Locale, { kind: CategoryKind; name: string; icon: CategoryIconId }[]> = {
  es: [
    { kind: 'expense', name: 'Alimentación', icon: 'food' },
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
    { kind: 'expense', name: 'Groceries', icon: 'food' },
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
  return [...SEED[locale]]
    .sort((a, b) => a.name.localeCompare(b.name, locale, { sensitivity: 'base' }))
    .map((row) => ({
      id: newId(),
      householdId,
      name: row.name,
      kind: row.kind,
      icon: row.icon,
      color: colorForName(row.name, row.kind),
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    }))
}
