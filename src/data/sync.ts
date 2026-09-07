import type { Household } from '../domain/types'
import { db, getMeta, setMeta } from './db'
import { supabase } from './supabase'
import {
  fromSnakeAccount,
  fromSnakeCard,
  fromSnakeCategory,
  fromSnakeCompany,
  fromSnakeHousehold,
  fromSnakeMembership,
  fromSnakeMovement,
  fromSnakePocket,
  fromSnakeProperty,
  toSnakeAccount,
  toSnakeCard,
  toSnakeCategory,
  toSnakeCompany,
  toSnakeHousehold,
  toSnakeMembership,
  toSnakeMovement,
  toSnakePocket,
  toSnakeProperty,
} from './mappers'

let flushing = false
let timer: number | undefined
let realtimeStarted = false

export function scheduleSync(): void {
  if (!supabase) return
  if (timer) window.clearTimeout(timer)
  timer = window.setTimeout(() => {
    void flushOutbox()
  }, 400)
}

export async function flushOutbox(): Promise<void> {
  if (!supabase || flushing) return
  if (typeof navigator !== 'undefined' && !navigator.onLine) return
  flushing = true
  try {
    const rank: Record<string, number> = {
      households: 0,
      memberships: 1,
      accounts: 2,
      cards: 3,
      pockets: 4,
      categories: 5,
      properties: 6,
      companies: 7,
      movements: 8,
    }
    const items = (await db.outbox.toArray()).sort(
      (a, b) => (rank[a.table] ?? 9) - (rank[b.table] ?? 9) || a.updatedAt.localeCompare(b.updatedAt),
    )
    for (const item of items) {
      const table = cloudTable(item.table)
      if (item.op === 'delete') {
        const id = (item.payload as { id?: string }).id
        if (id) {
          const { error } = await supabase.from(table).delete().eq('id', id)
          if (error) throw error
        }
      } else {
        const payload = toCloud(item.table, item.payload) as Record<string, unknown>
        const { error } = await supabase.from(table).upsert(payload)
        if (error) throw error
      }
      await db.outbox.delete(item.key)
    }
    await setMeta('lastSyncedAt', new Date().toISOString())
  } catch {
    // Stay queued; the banner will keep retrying.
  } finally {
    flushing = false
  }
}

export async function pullHousehold(householdId: string): Promise<void> {
  if (!supabase) return
  const tables = [
    'households',
    'memberships',
    'accounts',
    'cards',
    'pockets',
    'categories',
    'properties',
    'companies',
    'movements',
  ] as const

  for (const table of tables) {
    const query =
      table === 'households'
        ? supabase.from(table).select('*').eq('id', householdId)
        : supabase.from(table).select('*').eq('household_id', householdId)
    const { data, error } = await query
    if (error || !data) continue
    const pending = new Set((await db.outbox.toArray()).map((item) => item.key))
    for (const raw of data as Record<string, unknown>[]) {
      const local = fromCloud(table, raw)
      const key = pendingKey(table, local)
      if (pending.has(key)) continue
      await putLocal(table, local)
    }
  }
}

export async function joinHouseholdCloud(
  inviteCode: string,
  displayName: string,
  locale: string,
  friendlyName = '',
) {
  if (!supabase) throw new Error('cloud_disabled')
  const { data, error } = await supabase.rpc('join_household', {
    p_code: inviteCode.trim().toUpperCase(),
    p_display_name: displayName.trim(),
    p_locale: locale,
    p_friendly_name: friendlyName.trim(),
  })
  if (error) throw error
  const householdId = String(data)
  await setMeta('householdId', householdId)
  await pullHousehold(householdId)
  return householdId
}

export async function startRealtime(householdId: string): Promise<void> {
  if (!supabase || realtimeStarted) return
  realtimeStarted = true
  const channel = supabase
    .channel(`household:${householdId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'movements', filter: `household_id=eq.${householdId}` },
      () => {
        void pullHousehold(householdId)
      },
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'accounts', filter: `household_id=eq.${householdId}` },
      () => {
        void pullHousehold(householdId)
      },
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'cards', filter: `household_id=eq.${householdId}` },
      () => {
        void pullHousehold(householdId)
      },
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'pockets', filter: `household_id=eq.${householdId}` },
      () => {
        void pullHousehold(householdId)
      },
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'properties', filter: `household_id=eq.${householdId}` },
      () => {
        void pullHousehold(householdId)
      },
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'companies', filter: `household_id=eq.${householdId}` },
      () => {
        void pullHousehold(householdId)
      },
    )
    .subscribe()
  void channel
}

export function bindSyncListeners(): void {
  if (typeof window === 'undefined') return
  window.addEventListener('online', () => {
    void flushOutbox()
    void resumePull()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void flushOutbox()
      void resumePull()
    }
  })
}

async function resumePull() {
  const householdId = await getMeta('householdId')
  if (householdId) await pullHousehold(householdId)
}

function cloudTable(table: string): string {
  return table
}

function toCloud(table: string, payload: unknown) {
  switch (table) {
    case 'households':
      return toSnakeHousehold(payload as Household)
    case 'memberships':
      return toSnakeMembership(payload as import('../domain/types').Membership)
    case 'accounts':
      return toSnakeAccount(payload as import('../domain/types').Account)
    case 'cards':
      return toSnakeCard(payload as import('../domain/types').Card)
    case 'pockets':
      return toSnakePocket(payload as import('../domain/types').Pocket)
    case 'categories':
      return toSnakeCategory(payload as import('../domain/types').Category)
    case 'properties':
      return toSnakeProperty(payload as import('../domain/types').Property)
    case 'companies':
      return toSnakeCompany(payload as import('../domain/types').Company)
    case 'movements':
      return toSnakeMovement(payload as import('../domain/types').Movement)
    default:
      return payload
  }
}

function fromCloud(table: string, raw: Record<string, unknown>) {
  switch (table) {
    case 'households':
      return fromSnakeHousehold(raw as Record<string, string>)
    case 'memberships':
      return fromSnakeMembership(raw as Record<string, string>)
    case 'accounts':
      return fromSnakeAccount(raw)
    case 'cards':
      return fromSnakeCard(raw)
    case 'pockets':
      return fromSnakePocket(raw)
    case 'categories':
      return fromSnakeCategory(raw)
    case 'properties':
      return fromSnakeProperty(raw)
    case 'companies':
      return fromSnakeCompany(raw)
    case 'movements':
      return fromSnakeMovement(raw)
    default:
      return raw
  }
}

function pendingKey(table: string, local: unknown): string {
  if (table === 'memberships') {
    const row = local as import('../domain/types').Membership
    return `memberships:${row.householdId}:${row.userId}`
  }
  return `${table}:${(local as { id: string }).id}`
}

async function putLocal(table: string, local: unknown) {
  switch (table) {
    case 'households':
      await db.households.put(local as import('../domain/types').Household)
      break
    case 'memberships':
      await db.memberships.put(local as import('../domain/types').Membership)
      break
    case 'accounts':
      await db.accounts.put(local as import('../domain/types').Account)
      break
    case 'cards':
      await db.cards.put(local as import('../domain/types').Card)
      break
    case 'pockets':
      await db.pockets.put(local as import('../domain/types').Pocket)
      break
    case 'categories':
      await db.categories.put(local as import('../domain/types').Category)
      break
    case 'properties':
      await db.properties.put(local as import('../domain/types').Property)
      break
    case 'companies':
      await db.companies.put(local as import('../domain/types').Company)
      break
    case 'movements':
      await db.movements.put(local as import('../domain/types').Movement)
      break
    default:
      break
  }
}
