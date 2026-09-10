import type { Account, Card, Movement, Pocket, Property } from './types'
import { ASSET_TYPES } from './types'

export function isLive(movement: Movement): boolean {
  return !movement.voidedAt
}

function resolveCard(
  cards: Card[] | Map<string, Card>,
  cardId: string,
): Card | undefined {
  return cards instanceof Map ? cards.get(cardId) : cards.find((c) => c.id === cardId)
}

export function toCardsById(cards: Card[]): Map<string, Card> {
  return new Map(cards.map((c) => [c.id, c]))
}

export function isCreditExpense(
  movement: Movement,
  cards: Card[] | Map<string, Card>,
): boolean {
  if (movement.type !== 'expense' || !movement.cardId) return false
  return resolveCard(cards, movement.cardId)?.kind === 'credit'
}

export function isCardPayment(
  movement: Movement,
  cards: Card[] | Map<string, Card>,
): boolean {
  if (movement.type !== 'transfer' || !movement.cardId) return false
  return resolveCard(cards, movement.cardId)?.kind === 'credit'
}

/**
 * One pass over movements → balances for every account, credit card, and pocket.
 * Prefer this on list screens instead of calling accountBalance per row.
 */
export type Ledger = {
  accounts: Map<string, number>
  creditCards: Map<string, number>
  pockets: Map<string, number>
  cardsById: Map<string, Card>
}

export function computeLedger(
  accounts: Account[],
  cards: Card[],
  pockets: Pocket[],
  movements: Movement[],
): Ledger {
  const cardsById = toCardsById(cards)
  const accountBal = new Map(accounts.map((a) => [a.id, a.openingBalance]))
  const creditBal = new Map(
    cards.filter((c) => c.kind === 'credit').map((c) => [c.id, c.openingBalance]),
  )
  const pocketBal = new Map(pockets.map((p) => [p.id, 0]))

  for (const movement of movements) {
    if (!isLive(movement)) continue

    if (movement.type === 'pocket_allocate') {
      if (!movement.pocketId) continue
      const cur = pocketBal.get(movement.pocketId) ?? 0
      pocketBal.set(
        movement.pocketId,
        cur + (movement.allocateDirection === 'out' ? -movement.amount : movement.amount),
      )
      continue
    }

    if (movement.type === 'income') {
      if (movement.accountId) {
        accountBal.set(
          movement.accountId,
          (accountBal.get(movement.accountId) ?? 0) + movement.amount,
        )
      }
      if (movement.pocketId) {
        pocketBal.set(
          movement.pocketId,
          (pocketBal.get(movement.pocketId) ?? 0) + movement.amount,
        )
      }
      continue
    }

    if (movement.type === 'expense') {
      if (isCreditExpense(movement, cardsById)) {
        if (movement.cardId) {
          creditBal.set(
            movement.cardId,
            (creditBal.get(movement.cardId) ?? 0) + movement.amount,
          )
        }
      } else if (movement.accountId) {
        accountBal.set(
          movement.accountId,
          (accountBal.get(movement.accountId) ?? 0) - movement.amount,
        )
      }
      if (movement.pocketId) {
        pocketBal.set(
          movement.pocketId,
          (pocketBal.get(movement.pocketId) ?? 0) - movement.amount,
        )
      }
      continue
    }

    if (movement.type === 'transfer') {
      if (movement.accountId) {
        accountBal.set(
          movement.accountId,
          (accountBal.get(movement.accountId) ?? 0) - movement.amount,
        )
      }
      if (movement.toAccountId) {
        accountBal.set(
          movement.toAccountId,
          (accountBal.get(movement.toAccountId) ?? 0) + movement.amount,
        )
      }
      if (movement.cardId && cardsById.get(movement.cardId)?.kind === 'credit') {
        creditBal.set(
          movement.cardId,
          (creditBal.get(movement.cardId) ?? 0) - movement.amount,
        )
      }
    }
  }

  return {
    accounts: accountBal,
    creditCards: creditBal,
    pockets: pocketBal,
    cardsById,
  }
}

export function accountBalance(
  account: Account,
  movements: Movement[],
  cards: Card[] | Map<string, Card>,
): number {
  const cardsById = cards instanceof Map ? cards : toCardsById(cards)
  let balance = account.openingBalance
  for (const movement of movements) {
    if (!isLive(movement) || movement.type === 'pocket_allocate') continue
    if (movement.type === 'income' && movement.accountId === account.id) {
      balance += movement.amount
      continue
    }
    if (movement.type === 'expense') {
      if (isCreditExpense(movement, cardsById)) continue
      if (movement.accountId === account.id) balance -= movement.amount
      continue
    }
    if (movement.type === 'transfer') {
      if (movement.accountId === account.id) balance -= movement.amount
      if (movement.toAccountId === account.id) balance += movement.amount
    }
  }
  return balance
}

export function creditCardBalance(card: Card, movements: Movement[]): number {
  if (card.kind !== 'credit') return 0
  let balance = card.openingBalance
  for (const movement of movements) {
    if (!isLive(movement) || movement.cardId !== card.id) continue
    if (movement.type === 'expense') balance += movement.amount
    if (movement.type === 'transfer') balance -= movement.amount
  }
  return balance
}

/** Sum of non-archived property values. */
export function propertyTotal(properties: Property[]): number {
  return properties.reduce((sum, p) => {
    if (p.archivedAt) return sum
    return sum + p.value
  }, 0)
}

/** Totals from an existing ledger (no second movement scan). */
export function netWorthFromLedger(
  ledger: Ledger,
  accounts: Account[],
  cards: Card[],
  properties: Property[] = [],
  includeProperty = false,
): { assets: number; debts: number; net: number } {
  let assets = 0
  let debts = 0
  for (const account of accounts) {
    if (account.archivedAt) continue
    const balance = ledger.accounts.get(account.id) ?? account.openingBalance
    if (ASSET_TYPES.includes(account.type)) {
      assets += balance
    } else {
      debts += Math.abs(balance)
    }
  }
  for (const card of cards) {
    if (card.archivedAt || card.kind !== 'credit') continue
    debts += Math.abs(ledger.creditCards.get(card.id) ?? card.openingBalance)
  }
  if (includeProperty) assets += propertyTotal(properties)
  return { assets, debts, net: assets - debts }
}

/**
 * Net worth from live (non-archived) accounts and credit cards.
 * Archived entities are excluded — same rule as properties.
 */
export function netWorth(
  accounts: Account[],
  cards: Card[],
  movements: Movement[],
  properties: Property[] = [],
  includeProperty = false,
) {
  return netWorthFromLedger(
    computeLedger(accounts, cards, [], movements),
    accounts,
    cards,
    properties,
    includeProperty,
  )
}

export type NetWorthItem = {
  id: string
  name: string
  kind: 'account' | 'card' | 'property'
  /** Account type, 'credit' for credit cards, or PropertyKind. */
  subtype: string
  amount: number
  archived: boolean
}

/** Line items + totals from an existing ledger (single source of balances). */
export function netWorthBreakdownFromLedger(
  ledger: Ledger,
  accounts: Account[],
  cards: Card[],
  properties: Property[] = [],
  includeProperty = false,
): {
  assets: NetWorthItem[]
  debts: NetWorthItem[]
  properties: NetWorthItem[]
  totals: { assets: number; debts: number; net: number }
} {
  const assetItems: NetWorthItem[] = []
  const debtItems: NetWorthItem[] = []
  const propertyItems: NetWorthItem[] = []

  for (const account of accounts) {
    if (account.archivedAt) continue
    const raw = ledger.accounts.get(account.id) ?? account.openingBalance
    const isAsset = ASSET_TYPES.includes(account.type)
    const item: NetWorthItem = {
      id: account.id,
      name: account.name,
      kind: 'account',
      subtype: account.type,
      amount: isAsset ? raw : Math.abs(raw),
      archived: false,
    }
    if (isAsset) assetItems.push(item)
    else debtItems.push(item)
  }

  for (const card of cards) {
    if (card.archivedAt || card.kind !== 'credit') continue
    debtItems.push({
      id: card.id,
      name: card.name,
      kind: 'card',
      subtype: 'credit',
      amount: Math.abs(ledger.creditCards.get(card.id) ?? card.openingBalance),
      archived: false,
    })
  }

  for (const property of properties) {
    if (property.archivedAt) continue
    propertyItems.push({
      id: property.id,
      name: property.name,
      kind: 'property',
      subtype: property.kind,
      amount: property.value,
      archived: false,
    })
  }

  const byAmountDesc = (a: NetWorthItem, b: NetWorthItem) => b.amount - a.amount
  assetItems.sort(byAmountDesc)
  debtItems.sort(byAmountDesc)
  propertyItems.sort(byAmountDesc)

  const totals = netWorthFromLedger(ledger, accounts, cards, properties, includeProperty)
  return { assets: assetItems, debts: debtItems, properties: propertyItems, totals }
}

/** Line-item breakdown behind household net worth (assets vs debts). */
export function netWorthBreakdown(
  accounts: Account[],
  cards: Card[],
  movements: Movement[],
  properties: Property[] = [],
  includeProperty = false,
): {
  assets: NetWorthItem[]
  debts: NetWorthItem[]
  properties: NetWorthItem[]
  totals: { assets: number; debts: number; net: number }
} {
  return netWorthBreakdownFromLedger(
    computeLedger(accounts, cards, [], movements),
    accounts,
    cards,
    properties,
    includeProperty,
  )
}

export function monthSpend(movements: Movement[], yearMonth: string): number {
  return movements.reduce((sum, movement) => {
    if (!isLive(movement)) return sum
    if (movement.type !== 'expense') return sum
    if (!movement.occurredOn.startsWith(yearMonth)) return sum
    return sum + movement.amount
  }, 0)
}

export function monthIncome(movements: Movement[], yearMonth: string): number {
  return movements.reduce((sum, movement) => {
    if (!isLive(movement)) return sum
    if (movement.type !== 'income') return sum
    if (!movement.occurredOn.startsWith(yearMonth)) return sum
    return sum + movement.amount
  }, 0)
}

export function pocketBalance(
  pocketId: string,
  movements: Movement[],
): number {
  let balance = 0
  for (const movement of movements) {
    if (!isLive(movement) || movement.pocketId !== pocketId) continue
    if (movement.type === 'pocket_allocate') {
      balance += movement.allocateDirection === 'out' ? -movement.amount : movement.amount
    } else if (movement.type === 'expense') {
      balance -= movement.amount
    } else if (movement.type === 'income') {
      balance += movement.amount
    }
  }
  return balance
}
