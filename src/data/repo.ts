import type {
  Account,
  Card,
  Category,
  Household,
  Membership,
  Movement,
  Pocket,
} from '../domain/types'
import { TIMEZONE } from '../domain/types'
import { newId, nowIso, randomInviteCode } from '../domain/ids'
import { seedCategories } from '../domain/seedCategories'
import { db, getMeta, setMeta } from './db'
import { queueWrite } from './outbox'

export async function loadSnapshot(householdId: string) {
  const [household, membershipsRaw, accounts, cards, pockets, categories, movements] =
    await Promise.all([
      db.households.get(householdId),
      db.memberships.where('householdId').equals(householdId).toArray(),
      db.accounts.where('householdId').equals(householdId).toArray(),
      db.cards.where('householdId').equals(householdId).toArray(),
      db.pockets.where('householdId').equals(householdId).toArray(),
      db.categories.where('householdId').equals(householdId).toArray(),
      db.movements.where('householdId').equals(householdId).toArray(),
    ])
  const memberships = membershipsRaw.map((m) => {
    const displayName = m.displayName ?? ''
    const friendly =
      m.friendlyName?.trim() ||
      displayName.trim().split(/\s+/).filter(Boolean)[0] ||
      displayName
    return { ...m, displayName, friendlyName: friendly }
  })
  return {
    household,
    memberships,
    accounts,
    cards,
    pockets,
    categories,
    movements,
  }
}

export async function createHousehold(input: {
  name: string
  displayName: string
  friendlyName: string
  locale: 'es' | 'en'
  userId: string
}): Promise<string> {
  const now = nowIso()
  const household: Household = {
    id: newId(),
    name: input.name.trim(),
    timezone: TIMEZONE,
    inviteCode: randomInviteCode(),
    createdAt: now,
    updatedAt: now,
  }
  const friendly =
    input.friendlyName.trim() ||
    input.displayName.trim().split(/\s+/).filter(Boolean)[0] ||
    input.displayName.trim()
  const membership: Membership = {
    householdId: household.id,
    userId: input.userId,
    displayName: input.displayName.trim(),
    friendlyName: friendly,
    locale: input.locale,
    createdAt: now,
    updatedAt: now,
  }
  const categories = seedCategories(household.id, input.locale)
  await db.transaction(
    'rw',
    db.households,
    db.memberships,
    db.categories,
    db.outbox,
    db.meta,
    async () => {
      await db.households.put(household)
      await db.memberships.put(membership)
      await db.categories.bulkPut(categories)
      await setMeta('householdId', household.id)
      await queueWrite('households', 'upsert', household)
      await queueWrite('memberships', 'upsert', membership)
      for (const category of categories) {
        await queueWrite('categories', 'upsert', category)
      }
    },
  )
  return household.id
}

export async function joinHouseholdLocal(household: Household, membership: Membership) {
  await db.transaction('rw', db.households, db.memberships, db.outbox, db.meta, async () => {
    await db.households.put(household)
    await db.memberships.put(membership)
    await setMeta('householdId', household.id)
    await queueWrite('memberships', 'upsert', membership)
  })
}

export async function saveAccount(account: Account) {
  await db.accounts.put(account)
  await queueWrite('accounts', 'upsert', account)
}

export async function saveCard(card: Card) {
  await db.cards.put(card)
  await queueWrite('cards', 'upsert', card)
}

export async function savePocket(pocket: Pocket) {
  await db.pockets.put(pocket)
  await queueWrite('pockets', 'upsert', pocket)
}

export async function saveCategory(category: Category) {
  await db.categories.put(category)
  await queueWrite('categories', 'upsert', category)
}

export async function saveMovement(movement: Movement) {
  await db.movements.put(movement)
  await queueWrite('movements', 'upsert', movement)
}

export async function saveMembership(membership: Membership) {
  await db.memberships.put(membership)
  await queueWrite('memberships', 'upsert', membership)
}

export async function saveHousehold(household: Household) {
  await db.households.put(household)
  await queueWrite('households', 'upsert', household)
}

export async function currentUserId(): Promise<string | undefined> {
  return getMeta('userId')
}

export async function ensureLocalUser(): Promise<string> {
  const existing = await getMeta('userId')
  if (existing) return existing
  const id = newId()
  await setMeta('userId', id)
  await setMeta('authMode', 'local')
  return id
}
