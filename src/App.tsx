import { type ReactNode, useMemo, useRef } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppShell } from './components/Layout'
import { MovementSheet } from './components/MovementSheet'
import { AccountDetailScreen } from './screens/AccountDetailScreen'
import { AccountsScreen } from './screens/AccountsScreen'
import { CardDetailScreen } from './screens/CardDetailScreen'
import { CategoriesScreen } from './screens/CategoriesScreen'
import { CompaniesScreen } from './screens/CompaniesScreen'
import { CompanyDetailScreen } from './screens/CompanyDetailScreen'
import { HomeScreen } from './screens/HomeScreen'
import { GuideScreen } from './screens/GuideScreen'
import { LoginScreen } from './screens/LoginScreen'
import { MonthScreen } from './screens/MonthScreen'
import { MoreScreen } from './screens/MoreScreen'
import { NetWorthScreen } from './screens/NetWorthScreen'
import { PocketsScreen } from './screens/PocketsScreen'
import { PropertyScreen } from './screens/PropertyScreen'
import { WelcomeScreen } from './screens/WelcomeScreen'
import { monthBounds, monthKey, zonedYmd } from './domain/periods'
import type { HouseholdEntities, Snapshot } from './domain/types'
import { log, logWarn } from './lib/log'
import { AppProvider, useAuth, useEntities, useMovements } from './state/AppProvider'
import { MovementSheetProvider, useMovementSheet } from './state/movementSheet'
import type { SheetTarget } from './state/movementSheet'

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
  const { ready, user } = useAuth()
  const { entities } = useEntities()
  const lastState = useRef<string>('')

  if (!ready) {
    if (lastState.current !== 'loading') {
      lastState.current = 'loading'
      log('router', 'state: loading — showing splash')
    }
    return (
      <div className="flex min-h-[100dvh] items-center justify-center">
        <p className="font-serif text-2xl text-teal">Bolsillo+</p>
      </div>
    )
  }

  if (!user) {
    if (lastState.current !== 'unauthenticated') {
      lastState.current = 'unauthenticated'
      log('router', 'state: unauthenticated — /welcome or /login only')
    }
    return (
      <Routes>
        <Route path="/welcome" element={<WelcomeScreen />} />
        <Route path="/login" element={<LoginScreen />} />
        <Route path="*" element={<RedirectWithLog to="/welcome" reason="unauthenticated" />} />
      </Routes>
    )
  }

  const hasHousehold = !!entities?.household
  const authKey = `auth:${hasHousehold ? 'hh' : 'no-hh'}`
  if (lastState.current !== authKey) {
    lastState.current = authKey
    log('router', `state: authenticated — hasHousehold=${String(hasHousehold)}`, {
      userId: user.id,
      email: user.email,
      household: entities?.household?.name ?? null,
    })
  }

  return (
    <MovementSheetProvider>
      <AuthenticatedRoutes hasHousehold={hasHousehold} />
    </MovementSheetProvider>
  )
}

function AuthenticatedRoutes({ hasHousehold }: { hasHousehold: boolean }) {
  const { user } = useAuth()
  const { entities } = useEntities()
  const { target, openNew, close } = useMovementSheet()

  return (
    <>
      <Routes>
        <Route
          element={
            <AppShell
              onAdd={() => {
                if (hasHousehold) {
                  openNew()
                } else {
                  logWarn('router', 'onAdd called but no household yet — ignored')
                }
              }}
            />
          }
        >
          <Route path="/" element={<HomeScreen />} />
          <Route
            path="/net-worth"
            element={
              <RequireHousehold>
                <NetWorthScreen />
              </RequireHousehold>
            }
          />
          <Route
            path="/month"
            element={
              <RequireHousehold>
                <MonthScreen />
              </RequireHousehold>
            }
          />
          <Route
            path="/accounts"
            element={
              <RequireHousehold>
                <AccountsScreen />
              </RequireHousehold>
            }
          />
          <Route
            path="/accounts/:accountId"
            element={
              <RequireHousehold>
                <AccountDetailScreen />
              </RequireHousehold>
            }
          />
          <Route
            path="/cards/:cardId"
            element={
              <RequireHousehold>
                <CardDetailScreen />
              </RequireHousehold>
            }
          />
          <Route
            path="/pockets"
            element={
              <RequireHousehold>
                <PocketsScreen />
              </RequireHousehold>
            }
          />
          <Route
            path="/property"
            element={
              <RequireHousehold>
                <PropertyScreen />
              </RequireHousehold>
            }
          />
          <Route
            path="/companies"
            element={
              <RequireHousehold>
                <CompaniesScreen />
              </RequireHousehold>
            }
          />
          <Route
            path="/companies/:companyId"
            element={
              <RequireHousehold>
                <CompanyDetailScreen />
              </RequireHousehold>
            }
          />
          <Route
            path="/categories"
            element={
              <RequireHousehold>
                <CategoriesScreen />
              </RequireHousehold>
            }
          />
          <Route
            path="/more"
            element={
              <RequireHousehold>
                <MoreScreen />
              </RequireHousehold>
            }
          />
          <Route path="/guide" element={<GuideScreen />} />
          <Route path="/welcome" element={<RedirectWithLog to="/" reason="already authenticated" />} />
          <Route path="/login" element={<RedirectWithLog to="/" reason="already authenticated" />} />
          <Route path="*" element={<RedirectWithLog to="/" reason="unknown route" />} />
        </Route>
      </Routes>

      {hasHousehold && user && entities ? (
        <MovementSheetHost
          entities={entities}
          userId={user.id}
          target={target}
          onClose={close}
        />
      ) : null}
    </>
  )
}

/**
 * Isolates MovementsCtx so route screens don't re-render on every movement write
 * when they only use entities / scoped Dexie queries.
 */
function MovementSheetHost({
  entities,
  userId,
  target,
  onClose,
}: {
  entities: HouseholdEntities
  userId: string
  target: SheetTarget | null
  onClose: () => void
}) {
  const { movements } = useMovements()
  const today = zonedYmd()
  const month = monthKey(today)
  const { start } = monthBounds(month)

  const monthMovements = useMemo(
    () => movements.filter((m) => m.occurredOn >= start && m.occurredOn <= today),
    [movements, start, today],
  )

  const snapshot = useMemo<Snapshot>(
    () => ({ ...entities, movements: monthMovements }),
    [entities, monthMovements],
  )

  const existing =
    target && target !== 'new'
      ? movements.find((m) => m.id === target.id) ?? target
      : null

  return (
    <MovementSheet
      open={target != null}
      onClose={onClose}
      snapshot={snapshot}
      userId={userId}
      existing={existing}
    />
  )
}

function RequireHousehold({ children }: { children: ReactNode }) {
  const { householdId } = useAuth()
  const { entities } = useEntities()
  const location = useLocation()
  const lastGate = useRef<string>('')

  if (entities?.household) {
    const key = `ok:${location.pathname}`
    if (lastGate.current !== key) {
      lastGate.current = key
      log('router', `RequireHousehold: ✓ allowed — ${location.pathname}`)
    }
    return <>{children}</>
  }
  if (householdId) {
    const key = `loading:${location.pathname}`
    if (lastGate.current !== key) {
      lastGate.current = key
      log('router', `RequireHousehold: snapshot still loading for ${location.pathname} — suspending`)
    }
    return null
  }
  logWarn('router', `RequireHousehold: ✗ no household — redirecting from ${location.pathname} to /`)
  return <Navigate to="/" replace />
}

function RedirectWithLog({ to, reason }: { to: string; reason: string }) {
  const location = useLocation()
  log('router', `redirect: ${location.pathname} → ${to} (${reason})`)
  return <Navigate to={to} replace />
}
