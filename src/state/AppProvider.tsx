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
import i18n from '../i18n'
import { log, logError, logWarn } from '../lib/log'

type ThemePref = 'system' | 'light' | 'dark'
type AuthUser = { id: string; email?: string }

interface AppState {
  ready: boolean
  online: boolean
  pending: number
  user: AuthUser | null
  householdId: string | undefined
  snapshot: Snapshot | null
  theme: ThemePref
  setTheme: (theme: ThemePref) => void
  refreshAuth: () => Promise<void>
}

const Ctx = createContext<AppState | null>(null)

function applyTheme(pref: ThemePref) {
  const dark =
    pref === 'dark' ||
    (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  const color = dark ? '#121916' : '#0E5C55'
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', color)
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [user, setUser] = useState<AuthUser | null>(null)
  const [online, setOnline] = useState(
    typeof navigator === 'undefined' ? true : navigator.onLine,
  )
  const [theme, setThemeState] = useState<ThemePref>('system')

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
    const pref = (localStorage.getItem('theme') as ThemePref | null) ?? 'system'
    setThemeState(pref)
    applyTheme(pref)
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

  // Keep theme in sync with system preference when set to 'system'.
  const setTheme = useCallback((pref: ThemePref) => {
    log('auth', `theme changed to: ${pref}`)
    localStorage.setItem('theme', pref)
    setThemeState(pref)
    applyTheme(pref)
  }, [])

  useEffect(() => {
    if (theme !== 'system') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyTheme('system')
    if (mq.addEventListener) mq.addEventListener('change', onChange)
    else mq.addListener(onChange)
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', onChange)
      else mq.removeListener(onChange)
    }
  }, [theme])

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
      refreshAuth,
    }),
    [ready, online, pending, user, householdId, snapshot, theme, setTheme, refreshAuth],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useApp(): AppState {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useApp outside provider')
  return ctx
}
