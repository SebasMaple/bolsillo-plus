import { useMemo } from 'react'
import { computeLedger, type Ledger } from '../domain/balances'
import { useEntities, useMovements } from '../state/AppProvider'

/** Memoized one-pass ledger for the current household. */
export function useLedger(): Ledger | null {
  const { entities } = useEntities()
  const { movements } = useMovements()
  return useMemo(() => {
    if (!entities) return null
    return computeLedger(entities.accounts, entities.cards, entities.pockets, movements)
  }, [entities, movements])
}
