import ExcelJS from 'exceljs'
import {
  accountBalance,
  creditCardBalance,
  monthSpend,
  netWorth,
  pocketBalance,
} from '../domain/balances'
import { cardUsageForMonth } from '../domain/cardUsage'
import { formatCop } from '../domain/money'
import { monthKey, zonedYmd } from '../domain/periods'
import type { Snapshot } from '../domain/types'

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

function summaryRows(snapshot: Snapshot) {
  const today = zonedYmd()
  const month = monthKey(today)
  const worth = netWorth(snapshot.accounts, snapshot.cards, snapshot.movements)
  const rows: (string | number)[][] = [
    ['Bolsillo+', snapshot.household?.name ?? ''],
    ['Patrimonio', worth.net],
    ['Activos', worth.assets],
    ['Deudas', worth.debts],
    ['Gastos del mes', monthSpend(snapshot.movements, month)],
    [],
    ['Cuentas'],
    ...snapshot.accounts.map((account) => [
      account.name,
      account.type,
      accountBalance(account, snapshot.movements, snapshot.cards),
    ]),
    [],
    ['Tarjetas'],
    ...snapshot.cards.map((card) => {
      const usage = cardUsageForMonth(card, snapshot.movements, today)
      return [
        card.name,
        card.kind,
        card.kind === 'credit' ? creditCardBalance(card, snapshot.movements) : '',
        usage.required ? `${usage.uses}/${usage.required}` : '',
        usage.status,
      ]
    }),
    [],
    ['Bolsillos'],
    ...snapshot.pockets.map((pocket) => [
      pocket.name,
      pocketBalance(pocket.id, snapshot.movements),
      pocket.target ?? '',
    ]),
  ]
  return rows
}

function movementRows(snapshot: Snapshot) {
  const header = [
    'Fecha',
    'Tipo',
    'Valor',
    'Descripción',
    'Cuenta',
    'Cuenta destino',
    'Tarjeta',
    'Bolsillo',
    'Categoría',
    'Quién',
    'Anulado',
  ]
  const body = [...snapshot.movements]
    .sort((a, b) => a.occurredOn.localeCompare(b.occurredOn))
    .map((movement) => [
      movement.occurredOn,
      movement.type,
      movement.amount,
      movement.description,
      snapshot.accounts.find((a) => a.id === movement.accountId)?.name ?? '',
      snapshot.accounts.find((a) => a.id === movement.toAccountId)?.name ?? '',
      snapshot.cards.find((c) => c.id === movement.cardId)?.name ?? '',
      snapshot.pockets.find((p) => p.id === movement.pocketId)?.name ?? '',
      snapshot.categories.find((c) => c.id === movement.categoryId)?.name ?? '',
      snapshot.memberships.find((m) => m.userId === movement.createdBy)?.displayName ?? '',
      movement.voidedAt ? 'sí' : '',
    ])
  return [header, ...body]
}

export async function exportXlsx(snapshot: Snapshot): Promise<void> {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Bolsillo+'
  const summary = workbook.addWorksheet('Resumen')
  summaryRows(snapshot).forEach((row) => summary.addRow(row))
  const movements = workbook.addWorksheet('Movimientos')
  movementRows(snapshot).forEach((row) => movements.addRow(row))
  const buffer = await workbook.xlsx.writeBuffer()
  download(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    `bolsillo-plus-${zonedYmd()}.xlsx`,
  )
}

export function exportCsv(snapshot: Snapshot): void {
  const rows = movementRows(snapshot)
  const csv = rows
    .map((row) =>
      row
        .map((cell) => {
          const value = String(cell)
          return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
        })
        .join(','),
    )
    .join('\n')
  download(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `bolsillo-plus-${zonedYmd()}.csv`)
}

export function sheetsValues(snapshot: Snapshot) {
  return {
    summary: summaryRows(snapshot).map((row) => row.map((cell) => (cell === '' ? '' : cell))),
    movements: movementRows(snapshot),
    netWorthLabel: snapshot.household
      ? `${snapshot.household.name} · ${formatCop(netWorth(snapshot.accounts, snapshot.cards, snapshot.movements).net)}`
      : 'Bolsillo+',
  }
}
