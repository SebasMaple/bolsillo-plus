import { useMemo } from 'react'
import { resolveViewScope, type ViewScope } from '../domain/viewScope'
import { useApp } from '../state/AppProvider'

/** Resolved household/person scope from shared AppProvider preference. */
export function useResolvedViewScope(): {
  scope: ViewScope
  /** Value to highlight in the UI (`household` or userId). */
  selected: string
  setViewScope: (next: string) => void
} {
  const { snapshot, viewScopeStored, setViewScope } = useApp()
  const memberIds = useMemo(
    () => new Set(snapshot?.memberships.map((m) => m.userId) ?? []),
    [snapshot],
  )
  const scope = useMemo(
    () => resolveViewScope(viewScopeStored, memberIds),
    [viewScopeStored, memberIds],
  )
  const selected = scope.mode === 'household' ? 'household' : scope.userId
  return { scope, selected, setViewScope }
}
