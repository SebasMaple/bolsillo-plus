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
import { TIMEZONE } from '../domain/types'
import { newId, nowIso, randomInviteCode } from '../domain/ids'
import { seedCategories } from '../domain/seedCategories'
import { buildDemoSeed } from '../domain/seedDemoData'
import { demoToolsEnabled } from '../lib/demoTools'
import { log } from '../lib/log'
import { db, getMeta, setMeta } from './db'
import { queueWrite } from './outbox'

export async function loadEntities(householdId: string) {
  const [
    household,
    membershipsRaw,
    accounts,
    cards,
    pockets,
    categories,
    properties,
    companies,
  ] = await Promise.all([
    db.households.get(householdId),
    db.memberships.where('householdId').equals(householdId).toArray(),
    db.accounts.where('householdId').equals(householdId).toArray(),
    db.cards.where('householdId').equals(householdId).toArray(),
    db.pockets.where('householdId').equals(householdId).toArray(),
    db.categories.where('householdId').equals(householdId).toArray(),
    db.properties.where('householdId').equals(householdId).toArray(),
    db.companies.where('householdId').equals(householdId).toArray(),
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
    accounts: accounts.map((a) => ({
      ...a,
      ownerUserId: a.ownerUserId ?? null,
    })),
    cards: cards.map((c) => ({
      ...c,
      ownerUserId: c.ownerUserId ?? null,
    })),
    pockets,
    categories: categories.map((c) => ({
      ...c,
      parentCategoryId: c.parentCategoryId ?? null,
    })),
    properties: properties.map((p) => ({
      ...p,
      ownerUserId: p.ownerUserId ?? null,
    })),
    companies: companies.map((c) => ({
      ...c,
      taxId: c.taxId ?? null,
    })),
  }
}

export async function loadMovements(householdId: string): Promise<Movement[]> {
  const movements = await db.movements.where('householdId').equals(householdId).toArray()
  return movements.map(normalizeMovement)
}

/** Inclusive YYYY-MM-DD range via compound index (does not load out-of-range rows). */
export async function loadMovementsInRange(
  householdId: string,
  startYmd: string,
  endYmdInclusive: string,
): Promise<Movement[]> {
  const movements = await db.movements
    .where('[householdId+occurredOn]')
    .between([householdId, startYmd], [householdId, endYmdInclusive], true, true)
    .toArray()
  return movements.map(normalizeMovement)
}

/**
 * Newest live movements via compound index (over-fetches to skip voided rows).
 * Prefer this over loading the full ledger for dashboard “recent” strips.
 */
export async function loadRecentMovements(
  householdId: string,
  limit = 20,
): Promise<Movement[]> {
  const overfetch = Math.max(limit * 4, 48)
  const rows = await db.movements
    .where('[householdId+occurredOn]')
    .between([householdId, ''], [householdId, '\uffff'], true, true)
    .reverse()
    .limit(overfetch)
    .toArray()
  return rows
    .map(normalizeMovement)
    .filter((m) => !m.voidedAt)
    .sort(
      (a, b) =>
        b.occurredOn.localeCompare(a.occurredOn) || b.createdAt.localeCompare(a.createdAt),
    )
    .slice(0, limit)
}

/** Live (non-voided) movement counts keyed by companyId — one table scan, no React snapshot. */
export async function loadCompanyMovementCounts(
  householdId: string,
): Promise<Map<string, number>> {
  const rows = await db.movements.where('householdId').equals(householdId).toArray()
  const counts = new Map<string, number>()
  for (const m of rows) {
    if (m.voidedAt || !m.companyId) continue
    counts.set(m.companyId, (counts.get(m.companyId) ?? 0) + 1)
  }
  return counts
}

export async function loadMovementsForAccount(
  householdId: string,
  accountId: string,
): Promise<Movement[]> {
  const [from, to] = await Promise.all([
    db.movements.where('accountId').equals(accountId).toArray(),
    db.movements.where('toAccountId').equals(accountId).toArray(),
  ])
  const byId = new Map<string, Movement>()
  for (const raw of [...from, ...to]) {
    if (raw.householdId !== householdId) continue
    byId.set(raw.id, normalizeMovement(raw))
  }
  return [...byId.values()].sort(
    (a, b) =>
      b.occurredOn.localeCompare(a.occurredOn) || b.createdAt.localeCompare(a.createdAt),
  )
}

export async function loadMovementsForCard(
  householdId: string,
  cardId: string,
): Promise<Movement[]> {
  const rows = await db.movements.where('cardId').equals(cardId).toArray()
  return rows
    .filter((m) => m.householdId === householdId)
    .map(normalizeMovement)
    .sort(
      (a, b) =>
        b.occurredOn.localeCompare(a.occurredOn) || b.createdAt.localeCompare(a.createdAt),
    )
}

export async function loadMovementsForCompany(
  householdId: string,
  companyId: string,
): Promise<Movement[]> {
  const rows = await db.movements.where('companyId').equals(companyId).toArray()
  return rows
    .filter((m) => m.householdId === householdId)
    .map(normalizeMovement)
    .sort(
      (a, b) =>
        b.occurredOn.localeCompare(a.occurredOn) || b.createdAt.localeCompare(a.createdAt),
    )
}

function normalizeMovement(m: Movement): Movement {
  return {
    ...m,
    companyId: m.companyId ?? null,
  }
}

export async function loadSnapshot(householdId: string) {
  const [entities, movements] = await Promise.all([
    loadEntities(householdId),
    loadMovements(householdId),
  ])
  return { ...entities, movements }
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
  // Sample data for DEV / demo preview builds so UI work doesn't need manual setup.
  if (demoToolsEnabled()) {
    await applyDemoSeed(household.id, input.userId, categories, input.locale)
  }
  return household.id
}

async function applyDemoSeed(
  householdId: string,
  userId: string,
  categories: Category[],
  locale: 'es' | 'en',
) {
  const seed = buildDemoSeed({ householdId, userId, locale, categories })
  await db.transaction(
    'rw',
    [
      db.memberships,
      db.accounts,
      db.cards,
      db.pockets,
      db.properties,
      db.companies,
      db.movements,
      db.outbox,
    ],
    async () => {
      // Partner membership is local-only (synthetic userId — not a real auth user).
      await db.memberships.bulkPut(seed.memberships)
      await db.accounts.bulkPut(seed.accounts)
      await db.cards.bulkPut(seed.cards)
      await db.pockets.bulkPut(seed.pockets)
      await db.properties.bulkPut(seed.properties)
      await db.companies.bulkPut(seed.companies)
      await db.movements.bulkPut(seed.movements)
      for (const account of seed.accounts) await queueWrite('accounts', 'upsert', account)
      for (const card of seed.cards) await queueWrite('cards', 'upsert', card)
      for (const pocket of seed.pockets) await queueWrite('pockets', 'upsert', pocket)
      for (const property of seed.properties) await queueWrite('properties', 'upsert', property)
      for (const company of seed.companies) await queueWrite('companies', 'upsert', company)
      for (const movement of seed.movements) await queueWrite('movements', 'upsert', movement)
    },
  )
  log('db', 'demo seed applied', {
    members: seed.memberships.length + 1,
    accounts: seed.accounts.length,
    cards: seed.cards.length,
    pockets: seed.pockets.length,
    properties: seed.properties.length,
    companies: seed.companies.length,
    movements: seed.movements.length,
  })
}

/**
 * Replaces accounts/cards/pockets/movements with the demo set (keeps household + categories).
 * Also upserts the synthetic partner membership for two-person view-scope testing.
 * Dev-only helper for resetting sample data without a full wipe.
 */
export async function reloadDemoData(householdId: string, userId: string): Promise<void> {
  const [categories, me] = await Promise.all([
    db.categories.where('householdId').equals(householdId).toArray(),
    db.memberships.get([householdId, userId]),
  ])
  const locale = me?.locale ?? 'es'
  await db.transaction(
    'rw',
    [
      db.accounts,
      db.cards,
      db.pockets,
      db.properties,
      db.companies,
      db.movements,
      db.outbox,
    ],
    async () => {
      await db.accounts.where('householdId').equals(householdId).delete()
      await db.cards.where('householdId').equals(householdId).delete()
      await db.pockets.where('householdId').equals(householdId).delete()
      await db.properties.where('householdId').equals(householdId).delete()
      await db.companies.where('householdId').equals(householdId).delete()
      await db.movements.where('householdId').equals(householdId).delete()
    },
  )
  await applyDemoSeed(householdId, userId, categories, locale)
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
  await db.transaction('rw', db.accounts, db.outbox, async () => {
    await db.accounts.put(account)
    await queueWrite('accounts', 'upsert', account)
  })
}

export async function saveCard(card: Card) {
  await db.transaction('rw', db.cards, db.outbox, async () => {
    await db.cards.put(card)
    await queueWrite('cards', 'upsert', card)
  })
}

export async function savePocket(pocket: Pocket) {
  await db.transaction('rw', db.pockets, db.outbox, async () => {
    await db.pockets.put(pocket)
    await queueWrite('pockets', 'upsert', pocket)
  })
}

export async function saveCategory(category: Category) {
  await db.transaction('rw', db.categories, db.outbox, async () => {
    await db.categories.put(category)
    await queueWrite('categories', 'upsert', category)
  })
}

export async function saveProperty(property: Property) {
  await db.transaction('rw', db.properties, db.outbox, async () => {
    await db.properties.put(property)
    await queueWrite('properties', 'upsert', property)
  })
}

export async function saveCompany(company: Company) {
  await db.transaction('rw', db.companies, db.outbox, async () => {
    await db.companies.put(company)
    await queueWrite('companies', 'upsert', company)
  })
}

export async function saveMovement(movement: Movement) {
  await db.transaction('rw', db.movements, db.outbox, async () => {
    await db.movements.put(movement)
    await queueWrite('movements', 'upsert', movement)
  })
}

export async function saveMembership(membership: Membership) {
  await db.transaction('rw', db.memberships, db.outbox, async () => {
    await db.memberships.put(membership)
    await queueWrite('memberships', 'upsert', membership)
  })
}

export async function saveHousehold(household: Household) {
  await db.transaction('rw', db.households, db.outbox, async () => {
    await db.households.put(household)
    await queueWrite('households', 'upsert', household)
  })
}

export async function currentUserId(): Promise<string | undefined> {
  return getMeta('userId')
}

/**
 * Ensures a local-mode user exists. Always sets authMode to `local` so a stale
 * cloud session cannot leave the app stuck with userId set but user=null.
 * Reuses an existing userId so household memberships stay linked.
 */
export async function ensureLocalUser(): Promise<string> {
  const existing = await getMeta('userId')
  const id = existing ?? newId()
  await setMeta('userId', id)
  await setMeta('authMode', 'local')
  return id
}
