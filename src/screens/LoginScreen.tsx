import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ensureLocalUser } from '../data/repo'
import { isCloudEnabled, supabase } from '../data/supabase'
import { Button, Chip, Field, TextInput } from '../components/ui'
import { useApp } from '../state/AppProvider'

type AuthTab = 'signin' | 'signup'

export function LoginScreen() {
  const { t } = useTranslation()
  const { refreshAuth } = useApp()
  const [tab, setTab] = useState<AuthTab>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showMagic, setShowMagic] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const trimmedEmail = email.trim()
  const canSubmitPassword =
    trimmedEmail.length > 0 && password.length >= (tab === 'signup' ? 6 : 1)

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

  async function local() {
    await ensureLocalUser()
    await refreshAuth()
  }

  return (
    <div className="flex min-h-[100dvh] flex-col justify-end px-5 pb-10 pt-16">
      <p className="text-sm font-semibold tracking-[0.2em] text-teal">BOLSILLO+</p>
      <h1 className="mt-4 font-serif text-4xl leading-tight">{t('auth.headline')}</h1>
      <p className="mt-3 text-muted">{t('auth.sub')}</p>

      {isCloudEnabled ? (
        <div className="mt-8">
          <div className="flex gap-2">
            <Chip active={tab === 'signin'} onClick={() => setTab('signin')}>
              {t('auth.signIn')}
            </Chip>
            <Chip active={tab === 'signup'} onClick={() => setTab('signup')}>
              {t('auth.signUp')}
            </Chip>
          </div>

          <form
            className="mt-4 grid gap-3"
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

          <div className="mt-4 border-t border-line pt-4">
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
                className="text-sm text-teal"
                onClick={() => setShowMagic(true)}
              >
                {t('auth.magicAlt')}
              </button>
            )}
          </div>
        </div>
      ) : null}

      <button type="button" className="mt-8 text-left text-sm text-muted" onClick={() => void local()}>
        {t('auth.local')}
        <span className="mt-1 block">{t('auth.localHint')}</span>
      </button>
    </div>
  )
}
