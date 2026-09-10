import { useEffect, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth, useEntities, useSync } from '../state/AppProvider'
import { isCloudEnabled } from '../data/supabase'
import { fullNameOf } from '../domain/memberName'
import { UserAvatar } from './UserAvatar'
import { HideValuesButton } from './HideValuesButton'
import { ViewScopeControl } from './ViewScopeControl'

/** Reset window scroll on every client-side route change. */
function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

/** Routes that show floating chrome controls on desktop. */
function usesShellViewScope(pathname: string): boolean {
  if (pathname === '/' || pathname === '/month' || pathname === '/accounts') return true
  if (pathname === '/net-worth' || pathname === '/property') return true
  if (pathname.startsWith('/accounts/') || pathname.startsWith('/cards/')) return true
  return false
}

export function AppShell({
  onAdd,
}: {
  onAdd: () => void
}) {
  const { t } = useTranslation()
  const { online, pending } = useSync()
  const { entities } = useEntities()
  const { user } = useAuth()
  const location = useLocation()
  const hideNav = location.pathname.startsWith('/guide') || !entities?.household
  const showScope = !hideNav && usesShellViewScope(location.pathname)
  const me = entities?.memberships.find((m) => m.userId === user?.id)
  const avatarName = fullNameOf(
    me,
    user?.email?.split('@')[0] || t('settings.you'),
  )

  const banner = (!online || (isCloudEnabled && pending > 0)) ? (
    <div className="bg-gold px-4 py-2 text-center text-sm font-medium text-[#1c2421]">
      {!online ? t('offline.offline') : t('offline.pending')}
    </div>
  ) : null

  return (
    <>
      <ScrollToTop />
      {/* ── Mobile / tablet layout (< 1024 px) ─────────────────────────────── */}
      <div className="flex min-h-[100dvh] flex-col pt-[var(--safe-top)] lg:hidden">
        {banner}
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
                className="-mt-8 mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[var(--solid)] text-[var(--solid-fg)] shadow-card"
                aria-label={t('movement.title')}
              >
                <PlusIcon />
              </button>
              <Tab to="/accounts" label={t('nav.accounts')} icon={<AccountsIcon />} />
              <Tab
                to="/more"
                label={t('nav.more')}
                icon={
                  user ? (
                    <UserAvatar name={avatarName} userId={user.id} size={26} />
                  ) : (
                    <MoreIcon />
                  )
                }
              />
            </div>
          </nav>
        )}
      </div>

      {/* ── Desktop layout (≥ 1024 px) ──────────────────────────────────────── */}
      <div className="hidden lg:block">
        {/* Fixed sidebar */}
        {hideNav ? null : (
          <aside className="fixed inset-y-0 left-0 z-30 flex w-60 flex-col border-r border-line bg-[var(--bg-elevated)] px-3 py-6">
            {/* Brand */}
            <div className="mb-8 px-3">
              <span className="font-serif text-2xl font-bold text-teal">Bolsillo+</span>
            </div>

            {/* Nav links */}
            <nav className="flex flex-col gap-1">
              <SideTab to="/" label={t('nav.home')} icon={<HomeIcon />} />
              <SideTab to="/month" label={t('nav.month')} icon={<MonthIcon />} />
              <SideTab to="/accounts" label={t('nav.accounts')} icon={<AccountsIcon />} />
              <SideTab to="/pockets" label={t('nav.pockets')} icon={<PocketsIcon />} />
              <SideTab to="/property" label={t('nav.property')} icon={<PropertyIcon />} />
              <SideTab to="/companies" label={t('nav.companies')} icon={<CompaniesIcon />} />
              <SideTab to="/categories" label={t('nav.categories')} icon={<CategoriesIcon />} />
              <SideTab to="/more" label={t('nav.settings')} icon={<SettingsIcon />} />
            </nav>

            {/* Add button */}
            <div className="mt-auto">
              <button
                type="button"
                onClick={onAdd}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--solid)] px-4 py-3 font-semibold text-[var(--solid-fg)] shadow-card transition hover:opacity-90 active:scale-[0.98]"
              >
                <PlusIcon />
                <span>{t('movement.title')}</span>
              </button>
            </div>
          </aside>
        )}

        {/* Main content — offset by sidebar width so it doesn't hide behind it */}
        <div className={`flex min-h-screen flex-col ${hideNav ? '' : 'pl-60'}`}>
          {banner}
          {!hideNav && showScope ? (
            <div className="pointer-events-none fixed right-6 top-5 z-20 hidden lg:block">
              <div className="pointer-events-auto flex items-center gap-2">
                {location.pathname === '/' ? <HideValuesButton /> : null}
                <ViewScopeControl />
              </div>
            </div>
          ) : null}
          <main className="flex-1">
            <Outlet />
          </main>
        </div>
      </div>
    </>
  )
}

/** Bottom tab (mobile) */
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

/** Sidebar tab (desktop) */
function SideTab({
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
        `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--line)] ${
          isActive
            ? 'bg-[var(--nav-active)] text-[var(--nav-active-fg)]'
            : 'text-muted hover:bg-[var(--bg)] hover:text-ink'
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

function PocketsIcon() {
  return (
    <Svg>
      <path d="M21 8H3a1 1 0 0 0-1 1v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a1 1 0 0 0-1-1z" />
      <path d="M16 8V6a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
      <circle cx="12" cy="13" r="2" />
    </Svg>
  )
}

function PropertyIcon() {
  return (
    <Svg>
      <path d="M4 20V10.5L12 4l8 6.5V20" />
      <path d="M9 20v-6h6v6" />
    </Svg>
  )
}

function CompaniesIcon() {
  return (
    <Svg>
      <rect x="4" y="8" width="16" height="12" rx="1.5" />
      <path d="M8 8V6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <path d="M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01" />
    </Svg>
  )
}

function CategoriesIcon() {
  return (
    <Svg>
      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
      <circle cx="7" cy="7" r="1.5" fill="currentColor" stroke="none" />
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

function SettingsIcon() {
  return (
    <Svg>
      <circle cx="12" cy="12" r="3" />
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
    </Svg>
  )
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden>
      <path
        d="M12 5v14M5 12h14"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  )
}
