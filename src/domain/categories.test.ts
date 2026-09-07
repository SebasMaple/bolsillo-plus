import { describe, expect, it } from 'vitest'
import {
  categoryGroups,
  categoryMatchesFilter,
  categoryPathLabel,
  childCategories,
  rootCategories,
  rootCategoryId,
} from './categories'
import type { Category } from './types'

const now = '2026-09-04T12:00:00.000Z'

function cat(
  partial: Pick<Category, 'id' | 'name'> & Partial<Category>,
): Category {
  return {
    householdId: 'h',
    kind: 'expense',
    icon: 'food',
    color: '#C45C26',
    parentCategoryId: null,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
    ...partial,
  }
}

describe('categories hierarchy', () => {
  const food = cat({ id: 'food', name: 'Alimentación' })
  const market = cat({ id: 'market', name: 'Mercado', parentCategoryId: 'food', icon: 'cart' })
  const restaurant = cat({
    id: 'rest',
    name: 'Restaurante',
    parentCategoryId: 'food',
  })
  const transport = cat({ id: 'transport', name: 'Transporte', icon: 'transport' })
  const all = [food, market, restaurant, transport]

  it('lists roots and children', () => {
    expect(rootCategories(all).map((c) => c.id)).toEqual(['food', 'transport'])
    expect(childCategories(all, 'food').map((c) => c.id)).toEqual(['market', 'rest'])
  })

  it('builds groups', () => {
    const groups = categoryGroups(all)
    expect(groups).toHaveLength(2)
    expect(groups[0].parent.id).toBe('food')
    expect(groups[0].children.map((c) => c.id)).toEqual(['market', 'rest'])
  })

  it('resolves root and path labels', () => {
    expect(rootCategoryId('market', all)).toBe('food')
    expect(rootCategoryId('food', all)).toBe('food')
    expect(categoryPathLabel(market, all)).toBe('Alimentación · Mercado')
    expect(categoryPathLabel(food, all)).toBe('Alimentación')
  })

  it('matches parent filter against children', () => {
    expect(categoryMatchesFilter('market', 'food', all)).toBe(true)
    expect(categoryMatchesFilter('food', 'food', all)).toBe(true)
    expect(categoryMatchesFilter('transport', 'food', all)).toBe(false)
    expect(categoryMatchesFilter('market', 'rest', all)).toBe(false)
  })
})
