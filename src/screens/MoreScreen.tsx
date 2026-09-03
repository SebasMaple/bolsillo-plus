import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button, Card } from '../components/ui'
import { supabase } from '../data/supabase'
import { saveMembership } from '../data/repo'
import { db, deleteMeta } from '../data/db'
import i18n from '../i18n'
import { useApp } from '../state/AppProvider'
import type { Locale } from '../domain/types'
import { nowIso } from '../domain/ids'

// Secondary settings area: appearance, language, household info, export, and sign out.
export function MoreScreen() {
  const { t } = useTranslation()
  const { snapshot, user, theme, setTheme, refreshAuth } = useApp()
  const navigate = useNavigate()
  const [copied, setCopied] = useState(false)
  const [sheetsMsg, setSheetsMsg] = useState<string | null>(null)
  const me = snapshot?.memberships.find((m) => m.userId === user?.id)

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
    const code = snapshot?.household?.inviteCode
    if (!code) return
    try {
      await navigator.clipboard.writeText(code)
    } catch {
      window.prompt(t('settings.invite'), code)
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  // Clears auth state and pending local sync state for a clean sign-out,
  // then navigates to /login (replace so Back doesn't return to a protected route).
  async function signOut() {
    await supabase?.auth.signOut()
    await deleteMeta('userId')
    await deleteMeta('householdId')
    await deleteMeta('authMode')
    await db.outbox.clear()
    await refreshAuth()
    navigate('/welcome', { replace: true })
  }

  return (
    <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8">
      <h1 className="font-serif text-3xl">{t('nav.more')}</h1>
      <div className="mt-4 grid gap-3">
        <Link to="/pockets" className="block">
          <Card>
            <p className="font-semibold">{t('nav.pockets')}</p>
          </Card>
        </Link>
        <Link to="/categories" className="block">
          <Card>
            <p className="font-semibold">{t('nav.categories')}</p>
          </Card>
        </Link>
        <Card>
          <p className="font-semibold">{t('settings.appearance')}</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {(['system', 'light', 'dark'] as const).map((item) => (
              <Button
                key={item}
                variant={theme === item ? 'primary' : 'ghost'}
                onClick={() => setTheme(item)}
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
        </Card>
        <Card>
          <p className="font-semibold">{t('settings.language')}</p>
          <div className="mt-3 flex gap-2">
            <Button variant={i18n.language.startsWith('es') ? 'primary' : 'ghost'} onClick={() => void setLocale('es')}>
              {t('settings.spanish')}
            </Button>
            <Button variant={i18n.language.startsWith('en') ? 'primary' : 'ghost'} onClick={() => void setLocale('en')}>
              {t('settings.english')}
            </Button>
          </div>
        </Card>
        <Card>
          <p className="font-semibold">{t('settings.household')}</p>
          <p className="mt-1 text-lg">{snapshot?.household?.name}</p>
          <p className="mt-3 text-sm text-muted">{t('settings.invite')}</p>
          <p className="font-serif text-3xl tracking-[0.3em]">{snapshot?.household?.inviteCode}</p>
          <Button variant="ghost" className="mt-3" onClick={() => void copyCode()}>
            {copied ? t('settings.copied') : t('settings.copy')}
          </Button>
          <p className="mt-4 text-sm font-medium">{t('settings.members')}</p>
          <ul className="mt-1 text-sm text-muted">
            {snapshot?.memberships.map((m) => (
              <li key={m.userId}>{m.displayName}</li>
            ))}
          </ul>
        </Card>
        <Card>
          <p className="font-semibold">{t('settings.export')}</p>
          <div className="mt-3 grid gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                if (!snapshot) return
                void import('../export/xlsx').then((mod) => mod.exportXlsx(snapshot))
              }}
            >
              {t('settings.exportXlsx')}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                if (!snapshot) return
                void import('../export/xlsx').then((mod) => mod.exportCsv(snapshot))
              }}
            >
              {t('settings.exportCsv')}
            </Button>
            <Button
              onClick={() => {
                if (!snapshot) return
                void import('../export/sheets').then((mod) =>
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
                )
              }}
            >
              {t('settings.exportSheets')}
            </Button>
            <p className="text-sm text-muted">{t('settings.sheetsHint')}</p>
            {sheetsMsg ? <p className="text-sm text-ok">{sheetsMsg}</p> : null}
          </div>
        </Card>
        <Card>
          <p className="font-semibold">{t('settings.install')}</p>
          <p className="mt-2 text-sm text-muted">{t('settings.installBody')}</p>
        </Card>
        <Link to="/guide" className="block">
          <Card>
            <p className="font-semibold">{t('settings.guide')}</p>
          </Card>
        </Link>
        <Button variant="danger" onClick={() => void signOut()}>
          {t('auth.signOut')}
        </Button>
      </div>
    </div>
  )
}
