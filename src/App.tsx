import { useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/Layout'
import { MovementSheet } from './components/MovementSheet'
import { AccountsScreen } from './screens/AccountsScreen'
import { CategoriesScreen } from './screens/CategoriesScreen'
import { DashboardScreen } from './screens/DashboardScreen'
import { GuideScreen } from './screens/GuideScreen'
import { LoginScreen } from './screens/LoginScreen'
import { MonthScreen } from './screens/MonthScreen'
import { MoreScreen } from './screens/MoreScreen'
import { OnboardingScreen } from './screens/OnboardingScreen'
import { PocketsScreen } from './screens/PocketsScreen'
import { AppProvider, useApp } from './state/AppProvider'

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Gate />
      </BrowserRouter>
    </AppProvider>
  )
}

function Gate() {
  const { ready, user, householdId, snapshot } = useApp()
  const [sheet, setSheet] = useState(false)

  if (!ready) {
    return <p className="px-5 py-16 text-muted">Bolsillo+</p>
  }
  if (!user) return <LoginScreen />
  if (!householdId) return <OnboardingScreen />
  if (!snapshot?.household) {
    return <p className="px-5 py-16 text-muted">Bolsillo+</p>
  }

  return (
    <>
      <Routes>
        <Route element={<AppShell onAdd={() => setSheet(true)} />}>
          <Route path="/" element={<DashboardScreen />} />
          <Route path="/month" element={<MonthScreen />} />
          <Route path="/accounts" element={<AccountsScreen />} />
          <Route path="/pockets" element={<PocketsScreen />} />
          <Route path="/categories" element={<CategoriesScreen />} />
          <Route path="/more" element={<MoreScreen />} />
          <Route path="/guide" element={<GuideScreen />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      <MovementSheet
        open={sheet}
        onClose={() => setSheet(false)}
        snapshot={snapshot}
        userId={user.id}
      />
    </>
  )
}
