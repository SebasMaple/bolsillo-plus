import { useMemo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { formatDayLabel } from '../domain/formatDay'
import { zonedYmd } from '../domain/periods'
import type { Movement } from '../domain/types'

export function groupMovementsByDay(movements: Movement[]): [string, Movement[]][] {
  const map = new Map<string, Movement[]>()
  for (const m of movements) {
    const list = map.get(m.occurredOn) ?? []
    list.push(m)
    map.set(m.occurredOn, list)
  }
  return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]))
}

/** Day headers + rows, same chrome as the month movements list. */
export function MovementDayGroups({
  movements,
  renderRow,
}: {
  movements: Movement[]
  renderRow: (movement: Movement) => ReactNode
}) {
  const { t, i18n } = useTranslation()
  const today = zonedYmd()
  const dayGroups = useMemo(() => groupMovementsByDay(movements), [movements])

  return (
    <div className="grid min-w-0 gap-5">
      {dayGroups.map(([day, rows]) => {
        const dayLabel = formatDayLabel(day, {
          today,
          locale: i18n.language,
          t,
        })
        return (
          <section
            key={day}
            className="movement-day-group"
            style={{ contentVisibility: 'auto', containIntrinsicSize: '0 120px' }}
          >
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
              {dayLabel}
            </h3>
            <div className="grid min-w-0 gap-2">{rows.map((movement) => renderRow(movement))}</div>
          </section>
        )
      })}
    </div>
  )
}
