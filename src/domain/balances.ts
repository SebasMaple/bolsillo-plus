import type { Account, Card, Movement } from './types'
import { ASSET_TYPES } from './types'

export function isLive(movement: Movement): boolean {
  return !movement.voidedAt
}

export function isCreditExpense(movement: Movement, cards: Card[]): boolean {
  if (movement.type !== 'expense' || !movement.cardId) return false
  const card = cards.find((c) => c.id === movement.cardId)
  return card?.kind === 'credit'
}

export function isCardPayment(movement: Movement, cards: Card[]): boolean {
  if (movement.type !== 'transfer' || !movement.cardId) return false
  const card = cards.find((c) => c.id === movement.cardId)
  return card?.kind === 'credit'
}

export function accountBalance(
  account: Account,
  movements: Movement[],
  cards: Card[],
): number {
  let balance = account.openingBalance
  for (const movement of movements) {
    if (!isLive(movement) || movement.type === 'pocket_allocate') continue
    if (movement.type === 'income' && movement.accountId === account.id) {
      balance += movement.amount
      continue
    }
    if (movement.type === 'expense') {
      if (isCreditExpense(movement, cards)) continue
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

export function netWorth(accounts: Account[], cards: Card[], movements: Movement[]) {
  let assets = 0
  let debts = 0
  for (const account of accounts) {
    const balance = accountBalance(account, movements, cards)
    if (ASSET_TYPES.includes(account.type)) {
      assets += balance
    } else {
      // Liabilities are always owed amounts ≥ 0 (opening may be signed either way).
      debts += Math.abs(balance)
    }
  }
  for (const card of cards) {
    if (card.kind === 'credit') debts += Math.abs(creditCardBalance(card, movements))
  }
  return { assets, debts, net: assets - debts }
}

export type NetWorthItem = {
  id: string
  name: string
  kind: 'account' | 'card'
  /** Account type, or 'credit' for credit cards. */
  subtype: string
  amount: number
  archived: boolean
}

/** Line-item breakdown behind household net worth (assets vs debts). */
export function netWorthBreakdown(
  accounts: Account[],
  cards: Card[],
  movements: Movement[],
): {
  assets: NetWorthItem[]
  debts: NetWorthItem[]
  totals: { assets: number; debts: number; net: number }
} {
  const assetItems: NetWorthItem[] = []
  const debtItems: NetWorthItem[] = []

  for (const account of accounts) {
    const raw = accountBalance(account, movements, cards)
    const isAsset = ASSET_TYPES.includes(account.type)
    const item: NetWorthItem = {
      id: account.id,
      name: account.name,
      kind: 'account',
      subtype: account.type,
      amount: isAsset ? raw : Math.abs(raw),
      archived: !!account.archivedAt,
    }
    if (isAsset) assetItems.push(item)
    else debtItems.push(item)
  }

  for (const card of cards) {
    if (card.kind !== 'credit') continue
    debtItems.push({
      id: card.id,
      name: card.name,
      kind: 'card',
      subtype: 'credit',
      amount: Math.abs(creditCardBalance(card, movements)),
      archived: !!card.archivedAt,
    })
  }

  const byAmountDesc = (a: NetWorthItem, b: NetWorthItem) => b.amount - a.amount
  assetItems.sort(byAmountDesc)
  debtItems.sort(byAmountDesc)

  const totals = netWorth(accounts, cards, movements)
  return { assets: assetItems, debts: debtItems, totals }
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
