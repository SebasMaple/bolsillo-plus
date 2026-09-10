import { Skeleton } from '../components/ui'
import { useAuth, useEntities } from '../state/AppProvider'
import { DashboardScreen } from './DashboardScreen'
import { OnboardingScreen } from './OnboardingScreen'

function HomeLoading() {
  return (
    <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8" aria-busy="true">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="mt-2 h-8 w-56" />
      <Skeleton className="mt-6 h-40 w-full rounded-3xl" />
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Skeleton className="h-24 rounded-3xl" />
        <Skeleton className="h-24 rounded-3xl" />
      </div>
      <Skeleton className="mt-6 h-6 w-28" />
      <Skeleton className="mt-3 h-16 w-full" />
      <Skeleton className="mt-2 h-16 w-full" />
    </div>
  )
}

// Home is the app entry after auth: it either shows setup or the real dashboard.
export function HomeScreen() {
  const { householdId } = useAuth()
  const { entities } = useEntities()
  if (entities?.household) return <DashboardScreen />
  // If a household id exists but data is still loading, avoid flashing setup again.
  if (householdId) return <HomeLoading />
  return <OnboardingScreen />
}
