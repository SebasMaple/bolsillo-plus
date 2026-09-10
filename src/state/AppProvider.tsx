import { useLiveQuery } from 'dexie-react-hooks'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { db, deleteMeta, getMeta, setMeta } from '../data/db'
import { loadEntities, loadMovements } from '../data/repo'
import { supabase } from '../data/supabase'
import {
  bindSyncListeners,
  flushOutbox,
  pullHousehold,
  startRealtime,
  stopRealtime,
} from '../data/sync'
import type { HouseholdEntities, Movement, Snapshot } from '../domain/types'
import {
  DEFAULT_THEME_MODE,
  DEFAULT_THEME_PALETTE,
  isThemeMode,
  migrateThemePalette,
  resolveDark,
  themeColorFor,
  type ThemeMode,
  type ThemePalette,
} from '../domain/theme'
import i18n from '../i18n'
import { log, logError, logWarn } from '../lib/log'
import { readHideValues, writeHideValues } from '../lib/hideValues'

type AuthUser = { id: string; email?: string }

const VIEW_SCOPE_KEY = 'bolsillo.viewScope'

function readViewScopeStored(): string {
  try {
    return localStorage.getItem(VIEW_SCOPE_KEY) ?? 'household'
  } catch {
    return 'household'
  }
}

export interface AuthState {
  ready: boolean
  user: AuthUser | null
  householdId: string | undefined
  refreshAuth: () => Promise<void>
}

export interface PrefsState {
  theme: ThemeMode
  setTheme: (theme: ThemeMode) => void
  palette: ThemePalette
  setPalette: (palette: ThemePalette) => void
  viewScopeStored: string
  setViewScope: (next: string) => void
  hideValues: boolean
  setHideValues: (hidden: boolean) => void
  toggleHideValues: () => void
}

export interface SyncState {
  online: boolean
  pending: number
}

export interface EntitiesState {
  /** Household entities without movements. Null when no household / still loading. */
  entities: HouseholdEntities | null
}

export interface MovementsState {
  movements: Movement[]
}

export interface DataState extends SyncState {
  snapshot: Snapshot | null
}

/** Combined app state — prefer scoped hooks to limit re-renders. */
export type AppState = AuthState & PrefsState & DataState

const AuthCtx = createContext<AuthState | null>(null)
const PrefsCtx = createContext<PrefsState | null>(null)
const SyncCtx = createContext<SyncState | null>(null)
const EntitiesCtx = createContext<EntitiesState | null>(null)
const MovementsCtx = createContext<MovementsState | null>(null)

function applyTheme(mode: ThemeMode, palette: ThemePalette) {
  const dark = resolveDark(mode)
  const root = document.documentElement
  root.dataset.theme = dark ? 'dark' : 'light'
  root.dataset.palette = palette
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', themeColorFor(mode, palette))
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [user, setUser] = useState<AuthUser | null>(null)
  const [online, setOnline] = useState(
    typeof navigator === 'undefined' ? true : navigator.onLine,
  )
  const [theme, setThemeState] = useState<ThemeMode>(DEFAULT_THEME_MODE)
  const [palette, setPaletteState] = useState<ThemePalette>(DEFAULT_THEME_PALETTE)
  const [viewScopeStored, setViewScopeStored] = useState(readViewScopeStored)
  const [hideValues, setHideValuesState] = useState(readHideValues)
  const authGen = useRef(0)

  const householdId = useLiveQuery(async () => (await db.meta.get('householdId'))?.value)
  const pending = useLiveQuery(() => db.outbox.count()) ?? 0

  // Separate live queries so entity writes don't reload all movements (and vice versa).
  const entities = useLiveQuery(async () => {
    if (!householdId) return null
    log('snapshot', 'loading entities for household', householdId)
    const next = await loadEntities(householdId)
    log('snapshot', 'entities loaded', {
      household: next.household?.name ?? null,
      accounts: next.accounts.length,
      categories: next.categories.length,
    })
    return next
  }, [householdId]) as HouseholdEntities | null | undefined

  const movements = useLiveQuery(async () => {
    if (!householdId) return [] as Movement[]
    log('snapshot', 'loading movements for household', householdId)
    const rows = await loadMovements(householdId)
    log('snapshot', 'movements loaded', { count: rows.length })
    return rows
  }, [householdId]) as Movement[] | undefined

  const refreshAuth = useCallback(async () => {
    const gen = ++authGen.current
    log('auth', 'refreshAuth called', { gen })
    try {
      if (supabase) {
        const { data } = await supabase.auth.getSession()
        if (gen !== authGen.current) return
        const sessionUser = data.session?.user
        if (sessionUser) {
          log('auth', 'cloud session found', { id: sessionUser.id, email: sessionUser.email })
          setUser({ id: sessionUser.id, email: sessionUser.email })
          await setMeta('userId', sessionUser.id)
          await setMeta('authMode', 'cloud')
          if (gen !== authGen.current) return

          const { data: membership } = await supabase
            .from('memberships')
            .select('household_id, locale')
            .eq('user_id', sessionUser.id)
            .limit(1)
            .maybeSingle()

          if (gen !== authGen.current) return

          if (membership?.household_id) {
            log('auth', 'membership found', {
              householdId: membership.household_id,
              locale: membership.locale,
            })
            await setMeta('householdId', membership.household_id as string)
            if (membership.locale === 'en' || membership.locale === 'es') {
              await i18n.changeLanguage(membership.locale)
              localStorage.setItem('locale', membership.locale)
            }
          } else {
            logWarn('auth', 'cloud user has no membership yet — onboarding needed')
          }
          return
        }
        log('auth', 'no active Supabase session')
      }

      const localId = await getMeta('userId')
      const mode = await getMeta('authMode')
      if (gen !== authGen.current) return

      if (localId && mode === 'local') {
        log('auth', 'local user found', { id: localId })
        setUser({ id: localId })
      } else {
        if (mode === 'cloud') {
          logWarn('auth', 'cloud session gone — clearing authMode for local recovery')
          await deleteMeta('authMode')
        }
        log('auth', 'no user — showing welcome/login')
        setUser(null)
      }
    } catch (err) {
      logError('auth', 'refreshAuth threw an error', err)
      if (gen === authGen.current) setUser(null)
    } finally {
      if (gen === authGen.current) {
        setReady(true)
        log('auth', 'ready = true')
      }
    }
  }, [])

  useEffect(() => {
    log('auth', 'AppProvider mounted — bootstrapping')
    const unbindSync = bindSyncListeners()
    const storedMode = localStorage.getItem('theme')
    const storedPalette = localStorage.getItem('themePalette')
    const mode = isThemeMode(storedMode) ? storedMode : DEFAULT_THEME_MODE
    const nextPalette = migrateThemePalette(storedPalette)
    if (storedPalette !== nextPalette) localStorage.setItem('themePalette', nextPalette)
    setThemeState(mode)
    setPaletteState(nextPalette)
    void refreshAuth()

    const { data } = supabase?.auth.onAuthStateChange((event) => {
      log('auth', `Supabase onAuthStateChange: ${event}`)
      void refreshAuth()
    }) ?? { data: { subscription: { unsubscribe() {} } } }

    const onOnline = () => {
      log('sync', 'network online')
      setOnline(true)
    }
    const onOffline = () => {
      logWarn('sync', 'network offline')
      setOnline(false)
    }
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)

    return () => {
      unbindSync()
      data.subscription.unsubscribe()
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      void stopRealtime()
    }
  }, [refreshAuth])

  useEffect(() => {
    if (!householdId) {
      log('household', 'householdId is not set — skipping sync')
      void stopRealtime()
      return
    }
    log('household', 'householdId resolved, starting sync', householdId)
    void pullHousehold(householdId).then(() => log('sync', 'pullHousehold done'))
    void startRealtime(householdId).then(() => log('sync', 'realtime connected'))
    void flushOutbox().then(() => log('sync', 'outbox flushed'))
    return () => {
      void stopRealtime()
    }
  }, [householdId])

  const setTheme = useCallback((mode: ThemeMode) => {
    log('auth', `theme mode changed to: ${mode}`)
    localStorage.setItem('theme', mode)
    setThemeState(mode)
  }, [])

  const setPalette = useCallback((next: ThemePalette) => {
    log('auth', `theme palette changed to: ${next}`)
    localStorage.setItem('themePalette', next)
    setPaletteState(next)
  }, [])

  const setViewScope = useCallback((next: string) => {
    setViewScopeStored(next)
    try {
      localStorage.setItem(VIEW_SCOPE_KEY, next)
    } catch {
      /* ignore quota / private mode */
    }
  }, [])

  const setHideValues = useCallback((hidden: boolean) => {
    setHideValuesState(hidden)
    writeHideValues(hidden)
  }, [])

  const toggleHideValues = useCallback(() => {
    setHideValuesState((prev) => {
      const next = !prev
      writeHideValues(next)
      return next
    })
  }, [])

  useEffect(() => {
    applyTheme(theme, palette)
  }, [theme, palette])

  useEffect(() => {
    if (theme !== 'system') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyTheme('system', palette)
    if (mq.addEventListener) mq.addEventListener('change', onChange)
    else mq.addListener(onChange)
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', onChange)
      else mq.removeListener(onChange)
    }
  }, [theme, palette])

  const authValue = useMemo<AuthState>(
    () => ({ ready, user, householdId, refreshAuth }),
    [ready, user, householdId, refreshAuth],
  )

  const prefsValue = useMemo<PrefsState>(
    () => ({
      theme,
      setTheme,
      palette,
      setPalette,
      viewScopeStored,
      setViewScope,
      hideValues,
      setHideValues,
      toggleHideValues,
    }),
    [
      theme,
      setTheme,
      palette,
      setPalette,
      viewScopeStored,
      setViewScope,
      hideValues,
      setHideValues,
      toggleHideValues,
    ],
  )

  const syncValue = useMemo<SyncState>(
    () => ({ online, pending }),
    [online, pending],
  )

  const entitiesValue = useMemo<EntitiesState>(
    () => ({ entities: entities ?? null }),
    [entities],
  )

  const movementsValue = useMemo<MovementsState>(
    () => ({ movements: movements ?? [] }),
    [movements],
  )

  return (
    <AuthCtx.Provider value={authValue}>
      <PrefsCtx.Provider value={prefsValue}>
        <SyncCtx.Provider value={syncValue}>
          <EntitiesCtx.Provider value={entitiesValue}>
            <MovementsCtx.Provider value={movementsValue}>{children}</MovementsCtx.Provider>
          </EntitiesCtx.Provider>
        </SyncCtx.Provider>
      </PrefsCtx.Provider>
    </AuthCtx.Provider>
  )
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthCtx)
  if (!ctx) throw new Error('useAuth outside provider')
  return ctx
}

export function usePrefs(): PrefsState {
  const ctx = useContext(PrefsCtx)
  if (!ctx) throw new Error('usePrefs outside provider')
  return ctx
}

export function useSync(): SyncState {
  const ctx = useContext(SyncCtx)
  if (!ctx) throw new Error('useSync outside provider')
  return ctx
}

/** Household entities only — does not re-render when movements change. */
export function useEntities(): EntitiesState {
  const ctx = useContext(EntitiesCtx)
  if (!ctx) throw new Error('useEntities outside provider')
  return ctx
}

/** Movements only — does not re-render when accounts/categories/etc. change. */
export function useMovements(): MovementsState {
  const ctx = useContext(MovementsCtx)
  if (!ctx) throw new Error('useMovements outside provider')
  return ctx
}

/**
 * Combined snapshot + sync flags. Re-renders when entities OR movements OR sync change.
 * Prefer `useEntities` / `useMovements` / `useSync` when you don't need everything.
 */
export function useData(): DataState {
  const sync = useSync()
  const { entities } = useEntities()
  const { movements } = useMovements()
  const snapshot = useMemo<Snapshot | null>(() => {
    if (!entities) return null
    return { ...entities, movements }
  }, [entities, movements])
  return useMemo(
    () => ({ online: sync.online, pending: sync.pending, snapshot }),
    [sync.online, sync.pending, snapshot],
  )
}

/** Convenience combiner — re-renders on any auth/prefs/data change. Prefer scoped hooks. */
export function useApp(): AppState {
  return { ...useAuth(), ...usePrefs(), ...useData() }
}
