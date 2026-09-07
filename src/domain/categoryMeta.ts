import type { Category, CategoryKind } from './types'

export const CATEGORY_ICONS = [
  'food',
  'transport',
  'utilities',
  'health',
  'housing',
  'education',
  'leisure',
  'clothes',
  'home',
  'cart',
  'phone',
  'gift',
  'travel',
  'pet',
  'gym',
  'salary',
  'transfer',
  'other',
] as const

export type CategoryIconId = (typeof CATEGORY_ICONS)[number]

export const CATEGORY_COLORS = [
  '#C45C26',
  '#2F6F9E',
  '#C4A35A',
  '#B42318',
  '#3D5A80',
  '#6B4C9A',
  '#C45B7A',
  '#7A4E2E',
  '#0E5C55',
  '#B45309',
  '#2F6F4E',
  '#4C6EF5',
]

const NAME_ICON: Record<string, CategoryIconId> = {
  alimentación: 'food',
  food: 'food',
  groceries: 'cart',
  mercado: 'cart',
  restaurante: 'food',
  restaurants: 'food',
  transporte: 'transport',
  transport: 'transport',
  servicios: 'utilities',
  utilities: 'utilities',
  salud: 'health',
  health: 'health',
  vivienda: 'housing',
  housing: 'housing',
  educación: 'education',
  education: 'education',
  ocio: 'leisure',
  leisure: 'leisure',
  ropa: 'clothes',
  clothes: 'clothes',
  casa: 'home',
  home: 'home',
  otros: 'other',
  other: 'other',
  salario: 'salary',
  salary: 'salary',
  transferencia: 'transfer',
  transfer: 'transfer',
  'otros ingresos': 'other',
  'other income': 'other',
}

export function isCategoryIcon(value: string | null | undefined): value is CategoryIconId {
  return !!value && (CATEGORY_ICONS as readonly string[]).includes(value)
}

export function styleForCategory(category: Pick<Category, 'name' | 'kind' | 'icon' | 'color'>): {
  icon: CategoryIconId
  color: string
} {
  const icon = isCategoryIcon(category.icon)
    ? category.icon
    : (NAME_ICON[category.name.trim().toLowerCase()] ?? (category.kind === 'income' ? 'salary' : 'other'))
  const color = category.color || colorForName(category.name, category.kind)
  return { icon, color }
}

export function colorForName(name: string, kind: CategoryKind): string {
  const seed = `${kind}:${name}`
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  return CATEGORY_COLORS[hash % CATEGORY_COLORS.length]
}
