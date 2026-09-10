import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ensureLocalUser } from '../data/repo'
import { resetAppData } from '../data/db'
import { demoToolsEnabled } from '../lib/demoTools'
import { isCloudEnabled, supabase } from '../data/supabase'
import { Button, Field, TextInput } from '../components/ui'
import { useAuth } from '../state/AppProvider'

type AuthTab = 'signin' | 'signup'

/**
 * Login / sign-up form, reached from WelcomeScreen.
 * Supports email + password (primary), magic link (secondary), and local-only mode.
 * The back chevron returns to /welcome.
 */
export function LoginScreen() {
  const { t } = useTranslation()
  const { refreshAuth } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [tab, setTab] = useState<AuthTab>(
    searchParams.get('tab') === 'signup' ? 'signup' : 'signin'
  )
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showMagic, setShowMagic] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const trimmedEmail = email.trim()
  const canSubmitPassword =
    trimmedEmail.length > 0 && password.length >= (tab === 'signup' ? 6 : 1)

  // Signs in or creates a cloud account using the selected auth tab.
  async function submitPassword() {
    if (!supabase || !canSubmitPassword) return
    setBusy(true)
    setError(null)
    const creds = { email: trimmedEmail, password }
    const { error: err } =
      tab === 'signin'
        ? await supabase.auth.signInWithPassword(creds)
        : await supabase.auth.signUp(creds)
    setBusy(false)
    if (err) setError(t('auth.error'))
    else await refreshAuth()
  }

  // Sends a passwordless email link for users who prefer magic-link auth.
  async function magic() {
    if (!supabase || !trimmedEmail) return
    setBusy(true)
    setError(null)
    const { error: err } = await supabase.auth.signInWithOtp({
      email: trimmedEmail,
      options: { emailRedirectTo: window.location.origin },
    })
    setBusy(false)
    if (err) setError(t('auth.error'))
    else setSent(true)
  }

  // Creates a local-only user so the app can be tried without cloud auth.
  async function local() {
    await ensureLocalUser()
    await refreshAuth()
  }

  // Wipes all local data then reloads — dev shortcut to start fresh.
  async function resetAndReload() {
    await resetAppData()
    window.location.reload()
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col px-5 pb-[calc(32px+var(--safe-bottom))] pt-[calc(16px+var(--safe-top))]">

      {/* ── Back chevron ─────────────────────────────────── */}
      <button
        type="button"
        onClick={() => navigate('/welcome')}
        className="flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-[var(--bg-elevated)] active:scale-95 transition-transform"
        aria-label={t('common.back')}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </button>

      {/* ── Page title ───────────────────────────────────── */}
      <div className="mt-6 mb-8">
        <h1 className="font-serif text-3xl leading-tight">{t('auth.headline')}</h1>
        <p className="mt-2 text-sm text-muted">{t('auth.sub')}</p>
      </div>

      {/* ── Cloud auth ────────────────────────────────────── */}
      {isCloudEnabled ? (
        <div className="grid gap-4">
          {/* Segmented tab: Sign in / Create account */}
          <div className="grid grid-cols-2 rounded-2xl border border-line p-1">
            <TabButton active={tab === 'signin'} onClick={() => setTab('signin')}>
              {t('auth.signIn')}
            </TabButton>
            <TabButton active={tab === 'signup'} onClick={() => setTab('signup')}>
              {t('auth.signUp')}
            </TabButton>
          </div>

          {/* Email + password form */}
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              void submitPassword()
            }}
          >
            <Field label={t('auth.email')}>
              <TextInput
                type="email"
                autoComplete="email"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <Field label={t('auth.password')}>
              <TextInput
                type="password"
                autoComplete={tab === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                placeholder={tab === 'signup' ? t('auth.passwordHint') : undefined}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            <Button className="w-full" type="submit" disabled={busy || !canSubmitPassword}>
              {tab === 'signin' ? t('auth.signIn') : t('auth.signUp')}
            </Button>
            {error ? <p className="text-sm text-danger">{error}</p> : null}
          </form>

          {/* Magic link secondary option */}
          <div className="border-t border-line pt-3 text-center">
            {showMagic ? (
              <div className="grid gap-3">
                <p className="text-sm text-muted">{t('auth.magicHint')}</p>
                <Button
                  variant="ghost"
                  className="w-full"
                  disabled={busy || !trimmedEmail}
                  onClick={() => void magic()}
                >
                  {t('auth.magic')}
                </Button>
                {sent ? <p className="text-sm text-ok">{t('auth.magicSent')}</p> : null}
              </div>
            ) : (
              <button
                type="button"
                className="text-sm text-teal underline-offset-2 hover:underline"
                onClick={() => setShowMagic(true)}
              >
                {t('auth.magicAlt')}
              </button>
            )}
          </div>
        </div>
      ) : null}

      {/* ── Local-only shortcut ───────────────────────────── */}
      <button
        type="button"
        className="mt-8 text-left text-sm text-muted"
        onClick={() => void local()}
      >
        {t('auth.local')}
        <span className="mt-0.5 block text-xs opacity-70">{t('auth.localHint')}</span>
      </button>

      {/* ── Dev reset button (DEV / demo preview builds) ─── */}
      {demoToolsEnabled() ? (
        <button
          type="button"
          className="mt-4 text-left text-xs text-danger opacity-50"
          onClick={() => void resetAndReload()}
        >
          ⚠ {t('auth.devReset')}
        </button>
      ) : null}
    </div>
  )
}

/** Segmented-control style tab for Sign in / Create account. */
function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl py-2 text-sm font-semibold transition ${
        active ? 'bg-teal text-[var(--bg)] shadow-card' : 'text-muted'
      }`}
    >
      {children}
    </button>
  )
}
