import { useApp } from '../state/AppProvider'
import { DashboardScreen } from './DashboardScreen'
import { OnboardingScreen } from './OnboardingScreen'

// Home is the app entry after auth: it either shows setup or the real dashboard.
export function HomeScreen() {
  const { snapshot, householdId } = useApp()
  if (snapshot?.household) return <DashboardScreen />
  // If a household id exists but data is still loading, avoid flashing setup again.
  if (householdId) return <p className="px-5 py-16 text-muted">Loading…</p>
  return <OnboardingScreen />
}

