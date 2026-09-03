import { useState, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppShell } from './components/Layout'
import { MovementSheet } from './components/MovementSheet'
import { AccountsScreen } from './screens/AccountsScreen'
import { CategoriesScreen } from './screens/CategoriesScreen'
import { HomeScreen } from './screens/HomeScreen'
import { GuideScreen } from './screens/GuideScreen'
import { LoginScreen } from './screens/LoginScreen'
import { MonthScreen } from './screens/MonthScreen'
import { MoreScreen } from './screens/MoreScreen'
import { PocketsScreen } from './screens/PocketsScreen'
import { WelcomeScreen } from './screens/WelcomeScreen'
import { AppProvider, useApp } from './state/AppProvider'
import { log, logWarn } from './lib/log'

/**
 * App root: provides global state and the browser router.
 */
export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Router />
      </BrowserRouter>
    </AppProvider>
  )
}

/**
 * Router decides which routes to activate based on auth + household state.
 *
 * Flow:
 *  1. Cold-start (loading) → centered "Bolsillo+" splash
 *  2. Not logged in        → /welcome (always shown first)
 *                            /login   (form, back-chevron → /welcome)
 *                            *        → redirect to /welcome
 *  3. Logged in, no household → / shows OnboardingScreen
 *                               all other protected routes → redirect to /
 *  4. Logged in + household   → full navigation
 *  5. Sign out → navigates to /welcome (replace, so Back doesn't loop)
 */
function Router() {
  const { ready, user, snapshot } = useApp()
  const [sheet, setSheet] = useState(false)

  // ── 1. Splash ──────────────────────────────────────────────────────────────
  if (!ready) {
    log('router', 'state: loading — showing splash')
    return (
      <div className="flex min-h-[100dvh] items-center justify-center">
        <p className="font-serif text-2xl text-teal">Bolsillo+</p>
      </div>
    )
  }

  // ── 2. Not authenticated ────────────────────────────────────────────────────
  if (!user) {
    log('router', 'state: unauthenticated — /welcome or /login only')
    return (
      <Routes>
        <Route path="/welcome" element={<WelcomeScreen />} />
        <Route path="/login"   element={<LoginScreen />} />
        <Route path="*"        element={<RedirectWithLog to="/welcome" reason="unauthenticated" />} />
      </Routes>
    )
  }

  // ── 3 & 4. Authenticated ────────────────────────────────────────────────────
  const hasHousehold = !!snapshot?.household
  log('router', `state: authenticated — hasHousehold=${String(hasHousehold)}`, {
    userId: user.id,
    email: user.email,
    household: snapshot?.household?.name ?? null,
  })

  return (
    <>
      <Routes>
        <Route element={<AppShell onAdd={() => {
          if (hasHousehold) {
            log('router', 'opening MovementSheet')
            setSheet(true)
          } else {
            logWarn('router', 'onAdd called but no household yet — ignored')
          }
        }} />}>
          {/* / shows Onboarding or Dashboard depending on household */}
          <Route path="/"           element={<HomeScreen />} />

          {/* Protected routes – redirect to / if no household yet */}
          <Route path="/month"      element={<RequireHousehold><MonthScreen /></RequireHousehold>} />
          <Route path="/accounts"   element={<RequireHousehold><AccountsScreen /></RequireHousehold>} />
          <Route path="/pockets"    element={<RequireHousehold><PocketsScreen /></RequireHousehold>} />
          <Route path="/categories" element={<RequireHousehold><CategoriesScreen /></RequireHousehold>} />
          <Route path="/more"       element={<RequireHousehold><MoreScreen /></RequireHousehold>} />

          {/* Guide accessible without household */}
          <Route path="/guide"   element={<GuideScreen />} />

          {/* /welcome and /login while authenticated → home */}
          <Route path="/welcome" element={<RedirectWithLog to="/" reason="already authenticated" />} />
          <Route path="/login"   element={<RedirectWithLog to="/" reason="already authenticated" />} />

          {/* Anything else → home */}
          <Route path="*"        element={<RedirectWithLog to="/" reason="unknown route" />} />
        </Route>
      </Routes>

      {hasHousehold ? (
        <MovementSheet
          open={sheet}
          onClose={() => { log('router', 'closing MovementSheet'); setSheet(false) }}
          snapshot={snapshot}
          userId={user.id}
        />
      ) : null}
    </>
  )
}

/**
 * Guards a route that requires an active household.
 * Redirects to / (which shows Onboarding) instead of rendering inline,
 * so the URL changes and Back works correctly.
 */
function RequireHousehold({ children }: { children: ReactNode }) {
  const { snapshot, householdId } = useApp()
  const location = useLocation()

  if (snapshot?.household) {
    log('router', `RequireHousehold: ✓ allowed — ${location.pathname}`)
    return <>{children}</>
  }
  if (householdId) {
    log('router', `RequireHousehold: snapshot still loading for ${location.pathname} — suspending`)
    return null  // briefly blank while IndexedDB hydrates
  }
  logWarn('router', `RequireHousehold: ✗ no household — redirecting from ${location.pathname} to /`)
  return <Navigate to="/" replace />
}

/**
 * A <Navigate> wrapper that logs the redirect reason before navigating.
 * Keeps all redirect logic visible in the DevTools console.
 */
function RedirectWithLog({ to, reason }: { to: string; reason: string }) {
  const location = useLocation()
  log('router', `redirect: ${location.pathname} → ${to} (${reason})`)
  return <Navigate to={to} replace />
}
