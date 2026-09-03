import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { ReactNode } from 'react'
import { useApp } from '../state/AppProvider'
import { isCloudEnabled } from '../data/supabase'

export function AppShell({
  onAdd,
}: {
  onAdd: () => void
}) {
  const { t } = useTranslation()
  const { online, pending, snapshot } = useApp()
  const location = useLocation()
  const hideNav = location.pathname.startsWith('/guide') || !snapshot?.household

  return (
    <div className="flex min-h-[100dvh] flex-col pt-[var(--safe-top)]">
      {!online || (isCloudEnabled && pending > 0) ? (
        <div className="bg-gold px-4 py-2 text-center text-sm font-medium text-[#1c2421]">
          {!online ? t('offline.offline') : t('offline.pending')}
        </div>
      ) : null}
      <div className="flex-1 pb-24">
        <Outlet />
      </div>
      {hideNav ? null : (
        <nav className="fixed bottom-0 left-1/2 z-40 w-full max-w-[720px] -translate-x-1/2 border-t border-line bg-cream pb-[var(--safe-bottom)]">
          <div className="grid grid-cols-5 items-end px-1 py-1.5">
            <Tab to="/" label={t('nav.home')} icon={<HomeIcon />} />
            <Tab to="/month" label={t('nav.month')} icon={<MonthIcon />} />
            <button
              type="button"
              onClick={onAdd}
              className="-mt-8 mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-teal text-[var(--bg)] shadow-card"
              aria-label={t('movement.title')}
            >
              <PlusIcon />
            </button>
            <Tab to="/accounts" label={t('nav.accounts')} icon={<AccountsIcon />} />
            <Tab to="/more" label={t('nav.more')} icon={<MoreIcon />} />
          </div>
        </nav>
      )}
    </div>
  )
}

function Tab({
  to,
  label,
  icon,
}: {
  to: string
  label: string
  icon: ReactNode
}) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `flex min-h-touch flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
          isActive ? 'text-teal' : 'text-muted'
        }`
      }
    >
      {icon}
      <span>{label}</span>
    </NavLink>
  )
}

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  )
}

function HomeIcon() {
  return (
    <Svg>
      <path d="M4 10.5 12 4l8 6.5V20H4v-9.5z" />
      <path d="M9 20v-6h6v6" />
    </Svg>
  )
}

function MonthIcon() {
  return (
    <Svg>
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M8 3.5v3M16 3.5v3M3.5 10h17" />
    </Svg>
  )
}

function AccountsIcon() {
  return (
    <Svg>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <path d="M3 10h18M7 14h4" />
    </Svg>
  )
}

function MoreIcon() {
  return (
    <Svg>
      <circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="18" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </Svg>
  )
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" fill="none" aria-hidden>
      <path
        d="M12 5v14M5 12h14"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  )
}
