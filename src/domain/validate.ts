import type { Account, Card, Category, MovementType } from './types'

export interface MovementDraft {
  type: MovementType
  amount: number
  occurredOn: string
  description: string
  accountId: string | null
  toAccountId: string | null
  cardId: string | null
  pocketId: string | null
  categoryId: string | null
  allocateDirection: 'in' | 'out' | null
}

export function validateMovement(
  draft: MovementDraft,
  accounts: Account[],
  cards: Card[],
  categories: Category[],
): string | null {
  if (!Number.isInteger(draft.amount) || draft.amount <= 0) {
    return 'amount'
  }
  if (draft.accountId && !accounts.some((a) => a.id === draft.accountId && !a.archivedAt)) {
    return 'account'
  }
  if (draft.toAccountId && !accounts.some((a) => a.id === draft.toAccountId && !a.archivedAt)) {
    return 'toAccount'
  }
  if (draft.cardId && !cards.some((c) => c.id === draft.cardId && !c.archivedAt)) {
    return 'card'
  }
  if (draft.categoryId && !categories.some((c) => c.id === draft.categoryId && !c.archivedAt)) {
    return 'category'
  }
  if (draft.description.length > 200) return 'description'

  const card = cards.find((c) => c.id === draft.cardId)

  if (draft.type === 'expense' || draft.type === 'income') {
    const liveCats = categories.filter((c) => !c.archivedAt && c.kind === draft.type)
    if (liveCats.length > 0 && !draft.categoryId) return 'category'
    if (draft.type === 'expense' && card?.kind === 'credit') {
      return null
    }
    // Expense/income tagged only to a pocket (envelope spend) is allowed.
    if (draft.pocketId && !draft.accountId && !draft.cardId) {
      return null
    }
    if (!draft.accountId) return 'account'
  }

  if (draft.type === 'transfer') {
    if (!draft.accountId) return 'account'
    if (card?.kind === 'credit') {
      if (draft.accountId === draft.toAccountId) return 'sameAccount'
      return null
    }
    if (!draft.toAccountId) return 'toAccount'
    if (draft.accountId === draft.toAccountId) return 'sameAccount'
  }

  if (draft.type === 'pocket_allocate') {
    if (!draft.pocketId) return 'pocket'
    if (draft.allocateDirection !== 'in' && draft.allocateDirection !== 'out') {
      return 'allocateDirection'
    }
  }

  if (card?.kind === 'debit' && card.linkedAccountId && draft.accountId) {
    if (draft.accountId !== card.linkedAccountId && draft.type === 'expense') {
      return 'debitMismatch'
    }
  }

  return null
}
