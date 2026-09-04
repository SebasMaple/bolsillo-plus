import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { Movement } from '../domain/types'
import { log } from '../lib/log'

export type SheetTarget = 'new' | Movement

interface MovementSheetApi {
  target: SheetTarget | null
  openNew: () => void
  openEdit: (movement: Movement) => void
  close: () => void
}

const MovementSheetCtx = createContext<MovementSheetApi | null>(null)

/** Opens the global create/edit movement sheet from any screen. */
export function useMovementSheet(): MovementSheetApi {
  const ctx = useContext(MovementSheetCtx)
  if (!ctx) throw new Error('useMovementSheet outside provider')
  return ctx
}

export function MovementSheetProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<SheetTarget | null>(null)

  const openNew = useCallback(() => {
    log('router', 'opening MovementSheet (new)')
    setTarget('new')
  }, [])

  const openEdit = useCallback((movement: Movement) => {
    log('router', 'opening MovementSheet (edit)', { id: movement.id })
    setTarget(movement)
  }, [])

  const close = useCallback(() => {
    log('router', 'closing MovementSheet')
    setTarget(null)
  }, [])

  const api = useMemo<MovementSheetApi>(
    () => ({ target, openNew, openEdit, close }),
    [target, openNew, openEdit, close],
  )

  return <MovementSheetCtx.Provider value={api}>{children}</MovementSheetCtx.Provider>
}
