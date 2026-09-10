import Dexie, { type Table } from 'dexie'
import type {
  Account,
  Card,
  Category,
  Company,
  Household,
  Membership,
  Movement,
  Pocket,
  Property,
} from '../domain/types'

export type OutboxOp = 'upsert' | 'delete'

export interface OutboxItem {
  key: string
  table:
    | 'households'
    | 'memberships'
    | 'accounts'
    | 'cards'
    | 'pockets'
    | 'categories'
    | 'properties'
    | 'companies'
    | 'movements'
  op: OutboxOp
  payload: unknown
  updatedAt: string
}

export interface MetaRow {
  key: string
  value: string
}

export class BolsilloDB extends Dexie {
  households!: Table<Household, string>
  memberships!: Table<Membership, [string, string]>
  accounts!: Table<Account, string>
  cards!: Table<Card, string>
  pockets!: Table<Pocket, string>
  categories!: Table<Category, string>
  properties!: Table<Property, string>
  companies!: Table<Company, string>
  movements!: Table<Movement, string>
  outbox!: Table<OutboxItem, string>
  meta!: Table<MetaRow, string>

  constructor() {
    super('bolsillo-plus')
    this.version(1).stores({
      households: 'id, inviteCode',
      memberships: '[householdId+userId], householdId, userId',
      accounts: 'id, householdId, archivedAt',
      cards: 'id, householdId, archivedAt',
      pockets: 'id, householdId, archivedAt',
      categories: 'id, householdId, kind, archivedAt',
      movements: 'id, householdId, occurredOn, type, cardId, accountId, pocketId, categoryId, createdBy, voidedAt',
      outbox: 'key, table, updatedAt',
      meta: 'key',
    })
    // parentCategoryId is stored on Category rows; index helps subcategory lookups.
    this.version(2).stores({
      categories: 'id, householdId, kind, archivedAt, parentCategoryId',
    })
    this.version(3).stores({
      properties: 'id, householdId, archivedAt',
      companies: 'id, householdId, archivedAt',
      movements:
        'id, householdId, occurredOn, type, cardId, accountId, pocketId, categoryId, companyId, createdBy, voidedAt',
    })
    // Compound date index for month/range scans without loading the full ledger.
    this.version(4).stores({
      movements:
        'id, householdId, [householdId+occurredOn], occurredOn, type, cardId, accountId, toAccountId, pocketId, categoryId, companyId, createdBy, voidedAt',
    })
  }
}

export const db = new BolsilloDB()

export async function getMeta(key: string): Promise<string | undefined> {
  const row = await db.meta.get(key)
  return row?.value
}

export async function setMeta(key: string, value: string): Promise<void> {
  await db.meta.put({ key, value })
}

export async function deleteMeta(key: string): Promise<void> {
  await db.meta.delete(key)
}

/**
 * Wipes every IndexedDB table and clears localStorage.
 * Use in dev/testing to start completely fresh without touching DevTools.
 */
export async function resetAppData(): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((table) => table.clear()))
  })
  localStorage.clear()
}
