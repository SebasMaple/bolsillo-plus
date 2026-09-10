import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button, Card } from '../components/ui'
import { UserAvatar } from '../components/UserAvatar'
import { supabase } from '../data/supabase'
import { saveMembership, reloadDemoData, loadSnapshot } from '../data/repo'
import { demoToolsEnabled } from '../lib/demoTools'
import { db, deleteMeta, resetAppData } from '../data/db'
import i18n from '../i18n'
import { useAuth, useEntities, usePrefs } from '../state/AppProvider'
import type { Locale } from '../domain/types'
import {
  THEME_PALETTES,
  THEME_SWATCHES,
  type ThemePalette,
} from '../domain/theme'
import { nowIso } from '../domain/ids'
import { casualNameOf, fullNameOf } from '../domain/memberName'

// Secondary settings area: appearance, language, household info, export, and sign out.
export function MoreScreen() {
  const { t } = useTranslation()
  const { user, householdId, refreshAuth } = useAuth()
  const { entities } = useEntities()
  const { theme, setTheme, palette, setPalette } = usePrefs()
  const navigate = useNavigate()
  const [copied, setCopied] = useState(false)
  const [sheetsMsg, setSheetsMsg] = useState<string | null>(null)
  const [demoMsg, setDemoMsg] = useState<string | null>(null)
  const me = entities?.memberships.find((m) => m.userId === user?.id)

  // Updates language locally and mirrors it to the membership when possible.
  async function setLocale(locale: Locale) {
    localStorage.setItem('locale', locale)
    await i18n.changeLanguage(locale)
    if (me) {
      await saveMembership({ ...me, locale, updatedAt: nowIso() })
    }
  }

  // Copies the household invite code, with a prompt fallback for limited browsers.
  async function copyCode() {
    const code = entities?.household?.inviteCode
    if (!code) return
    try {
      await navigator.clipboard.writeText(code)
    } catch {
      window.prompt(t('settings.invite'), code)
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  // Clears auth meta and pending sync queue, then navigates to /welcome
  // (replace so Back doesn't return to a protected route).
  async function signOut() {
    try {
      await supabase?.auth.signOut()
    } catch {
      /* still clear local session even if network sign-out fails */
    }
    await deleteMeta('userId')
    await deleteMeta('householdId')
    await deleteMeta('authMode')
    await db.outbox.clear()
    await refreshAuth()
    navigate('/welcome', { replace: true })
  }

  const fullName = fullNameOf(
    me,
    user?.email?.split('@')[0] || t('settings.you'),
  )
  const casual = casualNameOf(me, fullName)

  return (
    <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8">
      <h1 className="font-serif text-3xl lg:hidden">{t('nav.more')}</h1>
      <h1 className="hidden font-serif text-3xl lg:block">{t('nav.settings')}</h1>

      {user ? (
        <div className="mt-5 flex items-center gap-3">
          <UserAvatar name={fullName} userId={user.id} size={52} />
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold">{fullName}</p>
            {casual !== fullName ? (
              <p className="truncate text-sm text-muted">
                {t('settings.goesBy', { name: casual })}
              </p>
            ) : null}
            {user.email ? (
              <p className="truncate text-sm text-muted">{user.email}</p>
            ) : (
              <p className="text-sm text-muted">{t('settings.signedInAs', { name: fullName })}</p>
            )}
          </div>
        </div>
      ) : null}

      <div className="mt-6 grid gap-6">
        {/* Mobile-only shortcuts — desktop already shows these in the side panel */}
        <section className="grid gap-2 lg:hidden">
          <SectionLabel>{t('settings.sectionBrowse')}</SectionLabel>
          <div className="overflow-hidden rounded-3xl bg-elevated shadow-card">
            <NavRow to="/pockets" label={t('nav.pockets')} />
            <Divider />
            <NavRow to="/property" label={t('nav.property')} />
            <Divider />
            <NavRow to="/companies" label={t('nav.companies')} />
            <Divider />
            <NavRow to="/categories" label={t('nav.categories')} />
          </div>
        </section>

        <section className="grid gap-2">
          <SectionLabel>{t('settings.sectionPrefs')}</SectionLabel>
          <Card className="grid gap-5">
            <div>
              <p className="font-semibold">{t('settings.appearance')}</p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {(['system', 'light', 'dark'] as const).map((item) => (
                  <Button
                    key={item}
                    variant={theme === item ? 'primary' : 'ghost'}
                    onClick={() => {
                      setTheme(item)
                      // Auto always uses Forest for both OS light and dark.
                      if (item === 'system') setPalette('forest')
                    }}
                  >
                    {t(
                      item === 'system'
                        ? 'settings.themeSystem'
                        : item === 'light'
                          ? 'settings.themeLight'
                          : 'settings.themeDark',
                    )}
                  </Button>
                ))}
              </div>

              <p className="mt-5 font-semibold">{t('settings.themeColors')}</p>
              <p className="mt-1 text-sm text-muted">{t('settings.themeColorsHint')}</p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {THEME_PALETTES.map((id) => (
                  <PaletteSwatch
                    key={id}
                    id={id}
                    selected={palette === id}
                    label={t(PALETTE_LABEL_KEY[id])}
                    onSelect={() => setPalette(id)}
                  />
                ))}
              </div>
            </div>

            <div className="border-t border-line pt-5">
              <p className="font-semibold">{t('settings.language')}</p>
              <div className="mt-3 flex gap-2">
                <Button
                  variant={i18n.language.startsWith('es') ? 'primary' : 'ghost'}
                  className="flex-1"
                  onClick={() => void setLocale('es')}
                >
                  <span aria-hidden className="mr-1.5">
                    🇨🇴
                  </span>
                  {t('settings.spanish')}
                </Button>
                <Button
                  variant={i18n.language.startsWith('en') ? 'primary' : 'ghost'}
                  className="flex-1"
                  onClick={() => void setLocale('en')}
                >
                  <span aria-hidden className="mr-1.5">
                    🇺🇸
                  </span>
                  {t('settings.english')}
                </Button>
              </div>
            </div>
          </Card>
        </section>

        <section className="grid gap-2">
          <SectionLabel>{t('settings.household')}</SectionLabel>
          <Card>
            <p className="text-lg font-semibold">{entities?.household?.name}</p>
            <p className="mt-4 text-sm text-muted">{t('settings.invite')}</p>
            <p className="mt-1 font-serif text-3xl tracking-[0.3em]">
              {entities?.household?.inviteCode}
            </p>
            <Button variant="ghost" className="mt-3" onClick={() => void copyCode()}>
              {copied ? t('settings.copied') : t('settings.copy')}
            </Button>
            <div className="mt-5 border-t border-line pt-4">
              <p className="text-sm font-medium">{t('settings.members')}</p>
              <ul className="mt-2 grid gap-1.5">
                {entities?.memberships.map((m) => (
                  <li key={m.userId} className="flex items-center gap-2 text-sm text-muted">
                    <UserAvatar name={m.displayName} userId={m.userId} size={24} />
                    <span>{m.displayName}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Card>
        </section>

        <section className="grid gap-2">
          <SectionLabel>{t('settings.sectionData')}</SectionLabel>
          <Card className="grid gap-3">
            <p className="font-semibold">{t('settings.export')}</p>
            <Button
              variant="ghost"
              onClick={() => {
                if (!householdId) return
                void loadSnapshot(householdId).then((snapshot) =>
                  import('../export/xlsx').then((mod) => mod.exportXlsx(snapshot)),
                )
              }}
            >
              {t('settings.exportXlsx')}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                if (!householdId) return
                void loadSnapshot(householdId).then((snapshot) =>
                  import('../export/xlsx').then((mod) => mod.exportCsv(snapshot)),
                )
              }}
            >
              {t('settings.exportCsv')}
            </Button>
            <Button
              onClick={() => {
                if (!householdId) return
                void loadSnapshot(householdId).then((snapshot) =>
                  import('../export/sheets').then((mod) =>
                    mod
                      .exportToGoogleSheets(snapshot)
                      .then((url) => {
                        setSheetsMsg(t('settings.sheetsOk'))
                        window.open(url, '_blank')
                      })
                      .catch((err: Error) => {
                        setSheetsMsg(
                          err.message === 'missing_client'
                            ? t('settings.sheetsNeedClient')
                            : t('auth.error'),
                        )
                      }),
                  ),
                )
              }}
            >
              {t('settings.exportSheets')}
            </Button>
            <p className="text-sm text-muted">{t('settings.sheetsHint')}</p>
            {sheetsMsg ? <p className="text-sm text-ok">{sheetsMsg}</p> : null}
            {demoToolsEnabled() ? (
              <div className="border-t border-line pt-3">
                <p className="font-semibold text-danger">{t('settings.devTools')}</p>
                <p className="mt-1 text-sm text-muted">{t('settings.devToolsHint')}</p>
                {householdId && user ? (
                  <Button
                    variant="ghost"
                    className="mt-3"
                    onClick={() => {
                      void reloadDemoData(householdId, user.id).then(() => {
                        setDemoMsg(t('settings.devDemoDone'))
                        window.setTimeout(() => setDemoMsg(null), 2000)
                      })
                    }}
                  >
                    {t('settings.devDemoReload')}
                  </Button>
                ) : null}
                <Button
                  variant="danger"
                  className="mt-3"
                  onClick={() => {
                    if (!window.confirm(t('settings.devWipeConfirm'))) return
                    void resetAppData().then(() => window.location.reload())
                  }}
                >
                  {t('settings.devWipe')}
                </Button>
                {demoMsg ? <p className="mt-2 text-sm text-ok">{demoMsg}</p> : null}
              </div>
            ) : null}
          </Card>
        </section>

        <section className="grid gap-2">
          <SectionLabel>{t('settings.sectionHelp')}</SectionLabel>
          <div className="overflow-hidden rounded-3xl bg-elevated shadow-card">
            <div className="p-4">
              <p className="font-semibold">{t('settings.install')}</p>
              <p className="mt-2 text-sm text-muted">{t('settings.installBody')}</p>
            </div>
            <Divider />
            <NavRow to="/guide" label={t('settings.guide')} />
          </div>
        </section>

        <Button variant="danger" onClick={() => void signOut()}>
          {t('auth.signOut')}
        </Button>
      </div>
    </div>
  )
}

function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <h2 className="px-1 text-xs font-semibold uppercase tracking-[0.14em] text-muted">
      {children}
    </h2>
  )
}

function Divider() {
  return <div className="border-t border-line" />
}

const PALETTE_LABEL_KEY: Record<ThemePalette, string> = {
  forest: 'settings.paletteForest',
  cursor: 'settings.paletteCursor',
  rose: 'settings.paletteRose',
  crimson: 'settings.paletteCrimson',
  coral: 'settings.paletteCoral',
  wine: 'settings.paletteWine',
  rust: 'settings.paletteRust',
}

function PaletteSwatch({
  id,
  selected,
  label,
  onSelect,
}: {
  id: ThemePalette
  selected: boolean
  label: string
  onSelect: () => void
}) {
  const { light, dark } = THEME_SWATCHES[id]
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={label}
      className={[
        'flex flex-col gap-2 rounded-2xl border-2 p-2 text-left transition active:scale-[0.98]',
        selected ? 'border-teal' : 'border-line',
      ].join(' ')}
      style={
        selected
          ? { background: 'color-mix(in srgb, var(--teal) 10%, var(--bg-elevated))' }
          : { background: 'var(--bg-elevated)' }
      }
    >
      <span className="flex h-12 overflow-hidden rounded-xl border border-line" aria-hidden>
        <span className="relative flex w-1/2 flex-col" style={{ background: light.bg }}>
          <span
            className="mt-auto h-3 w-full"
            style={{ background: light.accent }}
          />
        </span>
        <span className="relative flex w-1/2 flex-col" style={{ background: dark.bg }}>
          <span
            className="mt-auto h-3 w-full"
            style={{ background: dark.accent }}
          />
        </span>
      </span>
      <span className="px-0.5 text-xs font-semibold text-ink">{label}</span>
    </button>
  )
}

function NavRow({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      className="flex min-h-touch items-center justify-between px-4 py-3.5 font-semibold"
    >
      <span>{label}</span>
      <span className="text-muted" aria-hidden>
        ›
      </span>
    </Link>
  )
}
