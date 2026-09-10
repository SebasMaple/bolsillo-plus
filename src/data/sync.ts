import type { RealtimeChannel } from '@supabase/supabase-js'
import type { Household } from '../domain/types'
import { log, logError, logWarn } from '../lib/log'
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
let retryTimer: number | undefined
let consecutiveFailures = 0
let activeChannel: RealtimeChannel | null = null
let activeHouseholdId: string | null = null
let listenersBound = false

const MAX_BACKOFF_MS = 30_000

export function scheduleSync(): void {
  if (!supabase) return
  if (timer) window.clearTimeout(timer)
  timer = window.setTimeout(() => {
    void flushOutbox()
  }, 400)
}

function scheduleRetry(): void {
  if (!supabase) return
  if (retryTimer) window.clearTimeout(retryTimer)
  const delay = Math.min(MAX_BACKOFF_MS, 400 * 2 ** Math.min(consecutiveFailures, 6))
  logWarn('sync', `scheduling outbox retry in ${delay}ms`, { consecutiveFailures })
  retryTimer = window.setTimeout(() => {
    void flushOutbox()
  }, delay)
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
        if (item.table === 'memberships') {
          const row = item.payload as { householdId?: string; userId?: string }
          if (!row.householdId || !row.userId) {
            await db.outbox.delete(item.key)
            continue
          }
          const { error } = await supabase
            .from(table)
            .delete()
            .eq('household_id', row.householdId)
            .eq('user_id', row.userId)
          if (error) throw error
        } else {
          const id = (item.payload as { id?: string }).id
          if (!id) {
            await db.outbox.delete(item.key)
            continue
          }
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
    consecutiveFailures = 0
    if (retryTimer) {
      window.clearTimeout(retryTimer)
      retryTimer = undefined
    }
  } catch (err) {
    consecutiveFailures += 1
    logError('sync', 'flushOutbox failed — leaving items queued', err)
    scheduleRetry()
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
    if (error) {
      logError('sync', `pullHousehold failed for ${table}`, error)
      continue
    }
    if (!data) continue
    const pending = new Set((await db.outbox.toArray()).map((item) => item.key))
    for (const raw of data as Record<string, unknown>[]) {
      const local = fromCloud(table, raw)
      const key = pendingKey(table, local)
      if (pending.has(key)) continue
      if (!(await isRemoteNewer(table, local))) continue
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

export async function stopRealtime(): Promise<void> {
  if (activeChannel && supabase) {
    log('sync', 'removing realtime channel', { householdId: activeHouseholdId })
    await supabase.removeChannel(activeChannel)
  }
  activeChannel = null
  activeHouseholdId = null
}

export async function startRealtime(householdId: string): Promise<void> {
  if (!supabase) return
  if (activeHouseholdId === householdId && activeChannel) return

  await stopRealtime()
  activeHouseholdId = householdId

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
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'categories', filter: `household_id=eq.${householdId}` },
      () => {
        void pullHousehold(householdId)
      },
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'memberships', filter: `household_id=eq.${householdId}` },
      () => {
        void pullHousehold(householdId)
      },
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'households', filter: `id=eq.${householdId}` },
      () => {
        void pullHousehold(householdId)
      },
    )
    .subscribe()

  activeChannel = channel
  log('sync', 'realtime subscribed', { householdId })
}

/** Idempotent window listeners for online / visibility flush. Returns unbind. */
export function bindSyncListeners(): () => void {
  if (typeof window === 'undefined') return () => {}
  if (listenersBound) return () => {}
  listenersBound = true

  const onOnline = () => {
    void flushOutbox()
    void resumePull()
  }
  const onVisibility = () => {
    if (document.visibilityState === 'visible') {
      void flushOutbox()
      void resumePull()
    }
  }
  window.addEventListener('online', onOnline)
  document.addEventListener('visibilitychange', onVisibility)

  return () => {
    window.removeEventListener('online', onOnline)
    document.removeEventListener('visibilitychange', onVisibility)
    listenersBound = false
  }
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

function updatedAtOf(row: unknown): string {
  return (row as { updatedAt?: string }).updatedAt ?? ''
}

/** Apply remote only when it is strictly newer than the local row (or local is missing). */
async function isRemoteNewer(table: string, remote: unknown): Promise<boolean> {
  const existing = await getLocal(table, remote)
  if (!existing) return true
  return updatedAtOf(remote) > updatedAtOf(existing)
}

async function getLocal(table: string, local: unknown): Promise<unknown | undefined> {
  switch (table) {
    case 'households':
      return db.households.get((local as { id: string }).id)
    case 'memberships': {
      const row = local as import('../domain/types').Membership
      return db.memberships.get([row.householdId, row.userId])
    }
    case 'accounts':
      return db.accounts.get((local as { id: string }).id)
    case 'cards':
      return db.cards.get((local as { id: string }).id)
    case 'pockets':
      return db.pockets.get((local as { id: string }).id)
    case 'categories':
      return db.categories.get((local as { id: string }).id)
    case 'properties':
      return db.properties.get((local as { id: string }).id)
    case 'companies':
      return db.companies.get((local as { id: string }).id)
    case 'movements':
      return db.movements.get((local as { id: string }).id)
    default:
      return undefined
  }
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
