import { describe, expect, it } from 'vitest'
import {
  accountBalance,
  computeLedger,
  creditCardBalance,
  netWorth,
  netWorthBreakdown,
  netWorthFromLedger,
  pocketBalance,
} from './balances'
import { cardUsageForMonth } from './cardUsage'
import { formatCop } from './money'
import { validateMovement } from './validate'
import type { Account, Card, Movement, Pocket, Property } from './types'

const now = '2026-09-02T12:00:00.000Z'

function account(partial: Partial<Account> & Pick<Account, 'id' | 'type' | 'openingBalance'>): Account {
  return {
    householdId: 'h',
    name: partial.name ?? partial.id,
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
    occurredOn: '2026-09-02',
    description: '',
    accountId: null,
    toAccountId: null,
    cardId: null,
    pocketId: null,
    categoryId: null,
    companyId: null,
    allocateDirection: null,
    createdBy: 'u',
    voidedAt: null,
    createdAt: now,
    updatedAt: now,
    ...partial,
  }
}

describe('money', () => {
  it('formats COP with grouping', () => {
    expect(formatCop(1250000)).toBe("$1'250.000")
    expect(formatCop(1000000)).toBe("$1'000.000")
    expect(formatCop(1000)).toBe('$1.000')
    expect(formatCop(-500)).toBe('−$500')
  })
})

describe('balances', () => {
  const checking = account({ id: 'chk', type: 'checking', openingBalance: 1_000_000 })
  const loan = account({ id: 'loan', type: 'loan', openingBalance: 200_000 })
  const visa = card({
    id: 'visa',
    kind: 'credit',
    openingBalance: 80_000,
    creditLimit: 2_000_000,
    minUsesPerPeriod: 3,
  })
  const debit = card({ id: 'deb', kind: 'debit', linkedAccountId: 'chk' })

  it('applies income, expense and transfers to accounts', () => {
    const movements = [
      movement({ id: '1', type: 'income', amount: 500_000, accountId: 'chk' }),
      movement({ id: '2', type: 'expense', amount: 100_000, accountId: 'chk' }),
      movement({ id: '3', type: 'transfer', amount: 50_000, accountId: 'chk', toAccountId: 'loan' }),
    ]
    expect(accountBalance(checking, movements, [])).toBe(1_350_000)
    expect(accountBalance(loan, movements, [])).toBe(250_000)
  })

  it('does not hit the bank for credit-card purchases', () => {
    const movements = [
      movement({ id: '1', type: 'expense', amount: 40_000, cardId: 'visa' }),
    ]
    expect(accountBalance(checking, movements, [visa])).toBe(1_000_000)
    expect(creditCardBalance(visa, movements)).toBe(120_000)
  })

  it('treats a transfer tagged to a credit card as a payment', () => {
    const movements = [
      movement({ id: '1', type: 'transfer', amount: 80_000, accountId: 'chk', cardId: 'visa' }),
    ]
    expect(accountBalance(checking, movements, [visa])).toBe(920_000)
    expect(creditCardBalance(visa, movements)).toBe(0)
  })

  it('ignores voided movements', () => {
    const movements = [
      movement({
        id: '1',
        type: 'expense',
        amount: 10_000,
        accountId: 'chk',
        voidedAt: now,
      }),
    ]
    expect(accountBalance(checking, movements, [debit])).toBe(1_000_000)
  })

  it('excludes archived accounts and cards from net worth totals', () => {
    const archived = account({
      id: 'old',
      type: 'checking',
      openingBalance: 5_000_000,
      archivedAt: now,
    })
    const archivedCard = card({
      id: 'oldvisa',
      kind: 'credit',
      openingBalance: 500_000,
      archivedAt: now,
    })
    const { assets, debts, net } = netWorth(
      [checking, archived],
      [visa, archivedCard],
      [],
    )
    expect(assets).toBe(1_000_000)
    expect(debts).toBe(80_000)
    expect(net).toBe(920_000)
  })

  it('computes net worth from assets minus loans and card debt', () => {
    const movements = [
      movement({ id: '1', type: 'expense', amount: 20_000, cardId: 'visa' }),
    ]
    const { assets, debts, net } = netWorth([checking, loan], [visa], movements)
    expect(assets).toBe(1_000_000)
    expect(debts).toBe(200_000 + 100_000)
    expect(net).toBe(700_000)
  })

  it('breaks net worth into asset and debt line items', () => {
    const movements = [
      movement({ id: '1', type: 'expense', amount: 20_000, cardId: 'visa' }),
    ]
    const { assets, debts, totals } = netWorthBreakdown([checking, loan], [visa], movements)
    expect(totals.net).toBe(700_000)
    expect(assets).toEqual([
      expect.objectContaining({ id: 'chk', kind: 'account', amount: 1_000_000 }),
    ])
    expect(debts.map((d) => d.id).sort()).toEqual(['loan', 'visa'])
    expect(debts.find((d) => d.id === 'visa')?.amount).toBe(100_000)
    expect(debts.find((d) => d.id === 'loan')?.amount).toBe(200_000)
  })

  it('treats signed loan balances as positive debt', () => {
    const negativeLoan = account({ id: 'loan2', type: 'loan', openingBalance: -482_500 })
    const { assets, debts, net } = netWorth([checking, negativeLoan], [], [])
    expect(assets).toBe(1_000_000)
    expect(debts).toBe(482_500)
    expect(net).toBe(517_500)
  })

  it('adds property to net worth only when includeProperty is true', () => {
    const car: Property = {
      id: 'car1',
      householdId: 'h',
      name: 'Mazda',
      kind: 'car',
      value: 40_000_000,
      ownerUserId: null,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    }
    const without = netWorth([checking], [], [], [car], false)
    expect(without.assets).toBe(1_000_000)
    expect(without.net).toBe(1_000_000)

    const withProp = netWorth([checking], [], [], [car], true)
    expect(withProp.assets).toBe(41_000_000)
    expect(withProp.net).toBe(41_000_000)

    const breakdown = netWorthBreakdown([checking], [], [], [car], false)
    expect(breakdown.totals.net).toBe(1_000_000)
    expect(breakdown.properties).toEqual([
      expect.objectContaining({ id: 'car1', kind: 'property', amount: 40_000_000 }),
    ])
  })

  it('tracks pocket envelopes independently of accounts', () => {
    const pocket: Pocket = {
      id: 'vac',
      householdId: 'h',
      name: 'Vacaciones',
      target: 2_000_000,
      color: '#0E5C55',
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    }
    const movements = [
      movement({
        id: '1',
        type: 'pocket_allocate',
        amount: 300_000,
        pocketId: pocket.id,
        allocateDirection: 'in',
      }),
      movement({
        id: '2',
        type: 'expense',
        amount: 40_000,
        accountId: 'chk',
        pocketId: pocket.id,
      }),
    ]
    expect(pocketBalance(pocket.id, movements)).toBe(260_000)
    expect(accountBalance(checking, movements, [])).toBe(960_000)
  })

  it('computeLedger matches per-entity balance helpers in one pass', () => {
    const pocket: Pocket = {
      id: 'vac',
      householdId: 'h',
      name: 'Vacaciones',
      target: 2_000_000,
      color: '#0E5C55',
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    }
    const movements = [
      movement({ id: '1', type: 'income', amount: 500_000, accountId: 'chk' }),
      movement({ id: '2', type: 'expense', amount: 40_000, cardId: 'visa' }),
      movement({
        id: '3',
        type: 'transfer',
        amount: 80_000,
        accountId: 'chk',
        cardId: 'visa',
      }),
      movement({
        id: '4',
        type: 'pocket_allocate',
        amount: 100_000,
        pocketId: pocket.id,
        allocateDirection: 'in',
      }),
      movement({
        id: '5',
        type: 'expense',
        amount: 20_000,
        accountId: 'chk',
        pocketId: pocket.id,
      }),
    ]
    const ledger = computeLedger([checking, loan], [visa], [pocket], movements)
    expect(ledger.accounts.get('chk')).toBe(accountBalance(checking, movements, [visa]))
    expect(ledger.accounts.get('loan')).toBe(accountBalance(loan, movements, [visa]))
    expect(ledger.creditCards.get('visa')).toBe(creditCardBalance(visa, movements))
    expect(ledger.pockets.get(pocket.id)).toBe(pocketBalance(pocket.id, movements))
  })

  it('netWorthFromLedger matches netWorth without a second scan source', () => {
    const movements = [
      movement({ id: '1', type: 'expense', amount: 20_000, cardId: 'visa' }),
    ]
    const ledger = computeLedger([checking, loan], [visa], [], movements)
    expect(netWorthFromLedger(ledger, [checking, loan], [visa])).toEqual(
      netWorth([checking, loan], [visa], movements),
    )
  })
})

describe('card usage', () => {
  const visa = card({ id: 'visa', kind: 'credit', minUsesPerPeriod: 3 })

  it('counts only live expenses in the month', () => {
    const movements = [
      movement({ id: '1', type: 'expense', amount: 1, cardId: 'visa', occurredOn: '2026-09-01' }),
      movement({ id: '2', type: 'expense', amount: 1, cardId: 'visa', occurredOn: '2026-09-10' }),
      movement({ id: '3', type: 'transfer', amount: 1, cardId: 'visa', occurredOn: '2026-09-11' }),
      movement({ id: '4', type: 'expense', amount: 1, cardId: 'visa', occurredOn: '2026-08-30' }),
    ]
    const usage = cardUsageForMonth(visa, movements, '2026-09-25', '2026-09')
    expect(usage.uses).toBe(2)
    expect(usage.status).toBe('risk')
  })

  it('is ok once the minimum is met', () => {
    const movements = [1, 2, 3].map((n) =>
      movement({
        id: String(n),
        type: 'expense',
        amount: 1,
        cardId: 'visa',
        occurredOn: `2026-09-0${n}`,
      }),
    )
    expect(cardUsageForMonth(visa, movements, '2026-09-12').status).toBe('ok')
  })

  it('marks a finished month as missed', () => {
    const movements = [
      movement({ id: '1', type: 'expense', amount: 1, cardId: 'visa', occurredOn: '2026-08-02' }),
    ]
    expect(cardUsageForMonth(visa, movements, '2026-09-02', '2026-08').status).toBe('missed')
  })

  it('does not mark the last day of the month as missed yet', () => {
    const movements = [
      movement({ id: '1', type: 'expense', amount: 1, cardId: 'visa', occurredOn: '2026-09-01' }),
    ]
    const usage = cardUsageForMonth(visa, movements, '2026-09-30', '2026-09')
    expect(usage.remainingDays).toBe(1)
    expect(usage.status).not.toBe('missed')
    expect(usage.status).toBe('risk')
  })
})

describe('validateMovement', () => {
  const accounts = [account({ id: 'chk', type: 'checking', openingBalance: 0 })]
  const cards = [card({ id: 'visa', kind: 'credit' })]
  const categories: never[] = []

  it('rejects zero amounts', () => {
    expect(
      validateMovement(
        {
          type: 'expense',
          amount: 0,
          occurredOn: '2026-09-02',
          description: '',
          accountId: 'chk',
          toAccountId: null,
          cardId: null,
          pocketId: null,
          categoryId: null,
          allocateDirection: null,
        },
        accounts,
        cards,
        categories,
      ),
    ).toBe('amount')
  })

  it('allows a credit purchase without a bank account', () => {
    expect(
      validateMovement(
        {
          type: 'expense',
          amount: 10_000,
          occurredOn: '2026-09-02',
          description: '',
          accountId: null,
          toAccountId: null,
          cardId: 'visa',
          pocketId: null,
          categoryId: null,
          allocateDirection: null,
        },
        accounts,
        cards,
        categories,
      ),
    ).toBeNull()
  })
})
