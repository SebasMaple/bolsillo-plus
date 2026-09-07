import type { Category } from './types'
import { sortByName } from './sort'

/** Top-level categories (no parent). */
export function rootCategories(categories: Category[]): Category[] {
  return sortByName(categories.filter((c) => !c.parentCategoryId))
}

/** Direct children of a parent category. */
export function childCategories(categories: Category[], parentId: string): Category[] {
  return sortByName(categories.filter((c) => c.parentCategoryId === parentId))
}

/** Walks up one level — subcategories only nest one deep. */
export function rootCategoryId(categoryId: string, categories: Category[]): string {
  const cat = categories.find((c) => c.id === categoryId)
  return cat?.parentCategoryId ?? categoryId
}

/** True when `movementCategoryId` is the filter id or a child of it. */
export function categoryMatchesFilter(
  movementCategoryId: string | null,
  filterCategoryId: string,
  categories: Category[],
): boolean {
  if (!movementCategoryId) return false
  if (movementCategoryId === filterCategoryId) return true
  const cat = categories.find((c) => c.id === movementCategoryId)
  return cat?.parentCategoryId === filterCategoryId
}

/** "Alimentación · Mercado" when nested; otherwise the category name. */
export function categoryPathLabel(
  category: Category | undefined,
  categories: Category[],
): string | null {
  if (!category) return null
  if (!category.parentCategoryId) return category.name
  const parent = categories.find((c) => c.id === category.parentCategoryId)
  return parent ? `${parent.name} · ${category.name}` : category.name
}

/** Groups live categories for pickers: roots with their children. */
export function categoryGroups(
  categories: Category[],
): { parent: Category; children: Category[] }[] {
  const roots = rootCategories(categories)
  return roots.map((parent) => ({
    parent,
    children: childCategories(categories, parent.id),
  }))
}
