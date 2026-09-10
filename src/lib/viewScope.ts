import { useMemo } from 'react'
import { resolveViewScope, type ViewScope } from '../domain/viewScope'
import { useEntities, usePrefs } from '../state/AppProvider'

/** Resolved household/person scope from shared AppProvider preference. */
export function useResolvedViewScope(): {
  scope: ViewScope
  /** Value to highlight in the UI (`household` or userId). */
  selected: string
  setViewScope: (next: string) => void
} {
  const { entities } = useEntities()
  const { viewScopeStored, setViewScope } = usePrefs()
  const memberIds = useMemo(
    () => new Set(entities?.memberships.map((m) => m.userId) ?? []),
    [entities],
  )
  const scope = useMemo(
    () => resolveViewScope(viewScopeStored, memberIds),
    [viewScopeStored, memberIds],
  )
  const selected = scope.mode === 'household' ? 'household' : scope.userId
  return { scope, selected, setViewScope }
}
