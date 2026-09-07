import { describe, expect, it } from 'vitest'
import { netWorth } from './balances'
import {
  filterAccounts,
  filterCards,
  filterMovementsForScope,
  filterProperties,
  movementInScope,
  resolveViewScope,
} from './viewScope'
import type { Account, Card, Movement, Property } from './types'

const now = '2026-09-07T12:00:00.000Z'

function account(partial: Partial<Account> & Pick<Account, 'id' | 'openingBalance'>): Account {
  return {
    householdId: 'h',
    name: partial.name ?? partial.id,
    type: 'checking',
    bank: null,
    lastFour: null,
    ownerUserId: null,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
    ...partial,
  }
}

function card(partial: Partial<Card> & Pick<Card, 'id' | 'kind'>): Card {
  return {
    householdId: 'h',
    name: partial.name ?? partial.id,
    bank: 'Bancolombia',
    brand: null,
    lastFour: null,
    creditLimit: null,
    minUsesPerPeriod: null,
    linkedAccountId: null,
    openingBalance: 0,
    ownerUserId: null,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
    ...partial,
  }
}

function movement(partial: Partial<Movement> & Pick<Movement, 'id' | 'type' | 'amount'>): Movement {
  return {
    householdId: 'h',
    occurredOn: '2026-09-07',
    description: '',
    accountId: null,
    toAccountId: null,
    cardId: null,
    pocketId: null,
    categoryId: null,
    companyId: null,
    allocateDirection: null,
    createdBy: 'u1',
    voidedAt: null,
    createdAt: now,
    updatedAt: now,
    ...partial,
  }
}

describe('viewScope', () => {
  const mine = account({ id: 'chk', openingBalance: 1_000_000, ownerUserId: 'u1', type: 'checking' })
  const shared = account({
    id: 'sav',
    openingBalance: 5_000_000,
    ownerUserId: null,
    type: 'savings',
  })
  const theirs = account({
    id: 'cash',
    openingBalance: 100_000,
    ownerUserId: 'u2',
    type: 'cash',
  })
  const myCard = card({ id: 'visa', kind: 'credit', openingBalance: 200_000, ownerUserId: 'u1' })
  const sharedCard = card({ id: 'deb', kind: 'debit', ownerUserId: null, linkedAccountId: 'sav' })

  it('filters accounts and cards by owner in person mode', () => {
    const scope = { mode: 'person' as const, userId: 'u1' }
    expect(filterAccounts([mine, shared, theirs], scope).map((a) => a.id)).toEqual(['chk'])
    expect(filterCards([myCard, sharedCard], scope).map((c) => c.id)).toEqual(['visa'])
  })

  it('returns all entities in household mode', () => {
    const scope = { mode: 'household' as const }
    expect(filterAccounts([mine, shared, theirs], scope)).toHaveLength(3)
    expect(filterCards([myCard, sharedCard], scope)).toHaveLength(2)
  })

  it('filters properties by owner in person mode', () => {
    const mineProp: Property = {
      id: 'car',
      householdId: 'h',
      name: 'Car',
      kind: 'car',
      value: 10,
      ownerUserId: 'u1',
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    }
    const sharedProp: Property = { ...mineProp, id: 'house', ownerUserId: null, kind: 'house' }
    const theirsProp: Property = { ...mineProp, id: 'land', ownerUserId: 'u2', kind: 'terrain' }
    expect(
      filterProperties([mineProp, sharedProp, theirsProp], { mode: 'person', userId: 'u1' }).map(
        (p) => p.id,
      ),
    ).toEqual(['car'])
    expect(
      filterProperties([mineProp, sharedProp, theirsProp], { mode: 'household' }),
    ).toHaveLength(3)
  })

  it('matches movements that touch scoped accounts or cards', () => {
    const accountIds = new Set(['chk'])
    const cardIds = new Set(['visa'])
    expect(
      movementInScope(movement({ id: '1', type: 'expense', amount: 10, accountId: 'chk' }), accountIds, cardIds),
    ).toBe(true)
    expect(
      movementInScope(movement({ id: '2', type: 'expense', amount: 10, cardId: 'visa' }), accountIds, cardIds),
    ).toBe(true)
    expect(
      movementInScope(
        movement({ id: '3', type: 'transfer', amount: 10, accountId: 'sav', toAccountId: 'chk' }),
        accountIds,
        cardIds,
      ),
    ).toBe(true)
    expect(
      movementInScope(movement({ id: '4', type: 'expense', amount: 10, accountId: 'sav' }), accountIds, cardIds),
    ).toBe(false)
  })

  it('scopes movements for spend lists without changing balance inputs', () => {
    const movements = [
      movement({ id: '1', type: 'expense', amount: 50_000, accountId: 'chk' }),
      movement({ id: '2', type: 'expense', amount: 20_000, accountId: 'sav' }),
      movement({ id: '3', type: 'expense', amount: 10_000, cardId: 'visa' }),
    ]
    const scoped = filterMovementsForScope(movements, [mine, shared], [myCard], {
      mode: 'person',
      userId: 'u1',
    })
    expect(scoped.map((m) => m.id)).toEqual(['1', '3'])
  })

  it('computes person net worth from owned entities only', () => {
    const movements = [
      movement({ id: '1', type: 'expense', amount: 100_000, accountId: 'chk' }),
      movement({ id: '2', type: 'expense', amount: 50_000, cardId: 'visa' }),
    ]
    const accounts = [mine, shared]
    const cards = [myCard]
    const household = netWorth(accounts, cards, movements)
    const personAccounts = filterAccounts(accounts, { mode: 'person', userId: 'u1' })
    const personCards = filterCards(cards, { mode: 'person', userId: 'u1' })
    const person = netWorth(personAccounts, personCards, movements)

    // Shared savings (5M) excluded from person view.
    expect(household.assets).toBeGreaterThan(person.assets)
    expect(person.assets).toBe(900_000) // 1M opening - 100k expense
    expect(person.debts).toBe(250_000) // 200k opening + 50k expense
    expect(person.net).toBe(650_000)
  })

  it('falls back to household when stored member left', () => {
    expect(resolveViewScope('u9', new Set(['u1', 'u2']))).toEqual({ mode: 'household' })
    expect(resolveViewScope('u1', new Set(['u1', 'u2']))).toEqual({
      mode: 'person',
      userId: 'u1',
    })
    expect(resolveViewScope('household', new Set(['u1']))).toEqual({ mode: 'household' })
  })
})
