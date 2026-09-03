import { db, type OutboxItem, type OutboxOp } from './db'
import { isCloudEnabled } from './supabase'
import { scheduleSync } from './sync'

type TableName = OutboxItem['table']

export async function queueWrite(
  table: TableName,
  op: OutboxOp,
  payload: { id?: string; householdId?: string; userId?: string; updatedAt: string },
): Promise<void> {
  if (!isCloudEnabled) return
  const idPart =
    table === 'memberships'
      ? `${payload.householdId}:${payload.userId}`
      : String(payload.id)
  const item: OutboxItem = {
    key: `${table}:${idPart}`,
    table,
    op,
    payload,
    updatedAt: payload.updatedAt,
  }
  await db.outbox.put(item)
  if (isCloudEnabled) scheduleSync()
}
