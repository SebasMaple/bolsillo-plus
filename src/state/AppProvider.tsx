import { useLiveQuery } from 'dexie-react-hooks'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { db, getMeta, setMeta } from '../data/db'
import { loadSnapshot } from '../data/repo'
import { supabase } from '../data/supabase'
import { bindSyncListeners, flushOutbox, pullHousehold, startRealtime } from '../data/sync'
import type { Snapshot } from '../domain/types'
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

interface AppState {
  ready: boolean
  online: boolean
  pending: number
  user: AuthUser | null
  householdId: string | undefined
  snapshot: Snapshot | null
  theme: ThemeMode
  setTheme: (theme: ThemeMode) => void
  palette: ThemePalette
  setPalette: (palette: ThemePalette) => void
  /** `'household'` or a membership `userId` — shared across the shell and screens. */
  viewScopeStored: string
  setViewScope: (next: string) => void
  /** Mask monetary amounts across Home (and any consumer). */
  hideValues: boolean
  setHideValues: (hidden: boolean) => void
  toggleHideValues: () => void
  refreshAuth: () => Promise<void>
}

const Ctx = createContext<AppState | null>(null)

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

  // Live queries – re-run automatically when IndexedDB changes.
  const householdId = useLiveQuery(async () => (await db.meta.get('householdId'))?.value)
  const pending = useLiveQuery(() => db.outbox.count()) ?? 0
  const snapshot = useLiveQuery(async () => {
    if (!householdId) return null
    log('snapshot', 'loading snapshot for household', householdId)
    const snap = await loadSnapshot(householdId)
    log('snapshot', 'snapshot loaded', {
      household: snap.household?.name ?? null,
      accounts: snap.accounts.length,
      movements: snap.movements.length,
      categories: snap.categories.length,
    })
    return snap
  }, [householdId]) as Snapshot | null | undefined

  /**
   * Resolves the current user from Supabase session or local meta.
   * Called on mount and whenever the Supabase auth state changes.
   */
  const refreshAuth = useCallback(async () => {
    log('auth', 'refreshAuth called')
    try {
      if (supabase) {
        const { data } = await supabase.auth.getSession()
        const sessionUser = data.session?.user
        if (sessionUser) {
          log('auth', 'cloud session found', { id: sessionUser.id, email: sessionUser.email })
          setUser({ id: sessionUser.id, email: sessionUser.email })
          await setMeta('userId', sessionUser.id)
          await setMeta('authMode', 'cloud')

          const { data: membership } = await supabase
            .from('memberships')
            .select('household_id, locale')
            .eq('user_id', sessionUser.id)
            .limit(1)
            .maybeSingle()

          if (membership?.household_id) {
            log('auth', 'membership found', { householdId: membership.household_id, locale: membership.locale })
            await setMeta('householdId', membership.household_id as string)
            await pullHousehold(membership.household_id as string)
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

      // Fall back to local user stored in IndexedDB meta.
      const localId = await getMeta('userId')
      const mode = await getMeta('authMode')
      if (localId && mode === 'local') {
        log('auth', 'local user found', { id: localId })
        setUser({ id: localId })
      } else {
        log('auth', 'no user — showing welcome/login')
        setUser(null)
      }
    } catch (err) {
      logError('auth', 'refreshAuth threw an error', err)
      setUser(null)
    } finally {
      setReady(true)
      log('auth', 'ready = true')
    }
  }, [])

  // Bootstrap: theme, first auth check, network listeners, Supabase auth subscription.
  useEffect(() => {
    log('auth', 'AppProvider mounted — bootstrapping')
    bindSyncListeners()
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

    const onOnline = () => { log('sync', 'network online'); setOnline(true) }
    const onOffline = () => { logWarn('sync', 'network offline'); setOnline(false) }
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)

    return () => {
      data.subscription.unsubscribe()
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [refreshAuth])

  // When householdId becomes available, pull fresh data and start realtime sync.
  useEffect(() => {
    if (!householdId) {
      log('household', 'householdId is not set — skipping sync')
      return
    }
    log('household', 'householdId resolved, starting sync', householdId)
    void pullHousehold(householdId).then(() => log('sync', 'pullHousehold done'))
    void startRealtime(householdId).then(() => log('sync', 'realtime connected'))
    void flushOutbox().then(() => log('sync', 'outbox flushed'))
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

  // Apply CSS vars + browser chrome whenever mode or palette changes.
  useEffect(() => {
    applyTheme(theme, palette)
  }, [theme, palette])

  // Keep theme in sync with system preference when set to 'system'.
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

  const value = useMemo<AppState>(
    () => ({
      ready,
      online,
      pending,
      user,
      householdId,
      snapshot: snapshot ?? null,
      theme,
      setTheme,
      palette,
      setPalette,
      viewScopeStored,
      setViewScope,
      hideValues,
      setHideValues,
      toggleHideValues,
      refreshAuth,
    }),
    [
      ready,
      online,
      pending,
      user,
      householdId,
      snapshot,
      theme,
      setTheme,
      palette,
      setPalette,
      viewScopeStored,
      setViewScope,
      hideValues,
      setHideValues,
      toggleHideValues,
      refreshAuth,
    ],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useApp(): AppState {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useApp outside provider')
  return ctx
}
