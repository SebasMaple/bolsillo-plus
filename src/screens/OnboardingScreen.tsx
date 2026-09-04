import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button, Field, TextInput } from '../components/ui'
import { createHousehold, currentUserId } from '../data/repo'
import { db, deleteMeta } from '../data/db'
import { isCloudEnabled, supabase } from '../data/supabase'
import { joinHouseholdCloud } from '../data/sync'
import i18n from '../i18n'
import { useApp } from '../state/AppProvider'
import { log, logError } from '../lib/log'

/**
 * First-run setup shown after login when the user has no household yet.
 * Offers two paths: create a new household or join one with a 6-letter code.
 * Visually distinct from the auth screens — warm, step-like, in-app feel.
 */
export function OnboardingScreen() {
  const { t } = useTranslation()
  const { refreshAuth, user } = useApp()
  const navigate = useNavigate()

  // Signs out and goes back to the welcome screen.
  // Must clear auth state first, otherwise the router redirects back to /.
  async function exitToWelcome() {
    log('auth', 'user exited onboarding — signing out')
    await supabase?.auth.signOut()
    await deleteMeta('userId')
    await deleteMeta('householdId')
    await deleteMeta('authMode')
    await db.outbox.clear()
    await refreshAuth()
    navigate('/welcome', { replace: true })
  }

  // Step 1: pick your display name.
  // Step 2: create a household or join one with a code.
  type Step = 'name' | 'household'
  const [step, setStep] = useState<Step>('name')
  const [mode, setMode] = useState<'create' | 'join'>('create')

  const [displayName, setDisplayName] = useState('')
  const [friendlyName, setFriendlyName] = useState('')
  const [householdName, setHouseholdName] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // Derive a first name from the email if no display name has been entered yet.
  const emailHint = user?.email?.split('@')[0] ?? ''

  const canAdvance = displayName.trim().length > 0 && friendlyName.trim().length > 0

  const canSave = useMemo(() => {
    if (mode === 'join') return code.trim().length === 6
    return householdName.trim().length > 0
  }, [householdName, code, mode])

  // Creates a new household or joins an existing one, then refreshes app state.
  async function submit() {
    if (!canSave || busy) return
    setError(null)
    setBusy(true)
    log('household', `submit: mode=${mode}`, { displayName, friendlyName, householdName, code })
    const userId = user?.id ?? (await currentUserId())
    if (!userId) { setBusy(false); return }
    const locale = i18n.language.startsWith('en') ? 'en' : 'es'
    try {
      if (mode === 'create') {
        await createHousehold({
          name: householdName.trim(),
          displayName: displayName.trim(),
          friendlyName: friendlyName.trim(),
          locale,
          userId,
        })
        log('household', 'household created')
      } else {
        if (!isCloudEnabled) {
          setError(t('onboarding.needCloud'))
          setBusy(false)
          return
        }
        await joinHouseholdCloud(
          code.trim(),
          displayName.trim(),
          locale,
          friendlyName.trim(),
        )
        log('household', 'joined household with code')
      }
      await refreshAuth()
    } catch (err) {
      logError('household', 'submit failed', err)
      setError(t('auth.error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col px-6 pb-[calc(40px+var(--safe-bottom))] pt-[calc(48px+var(--safe-top))]">

      {/* ── Top bar: step indicator left, X right ────────── */}
      <div className="flex items-center justify-between">
        {/* Step dots */}
        <div className="flex items-center gap-2">
          <StepDot active={step === 'name'} done={step === 'household'} />
          <div className="h-px w-6 bg-line" />
          <StepDot active={step === 'household'} done={false} />
        </div>

        {/* X — signs out and returns to welcome */}
        <button
          type="button"
          aria-label={t('common.back')}
          onClick={() => void exitToWelcome()}
          className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-[var(--bg-elevated)] active:scale-95 transition-transform"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      {step === 'name' ? (
        /* ── Step 1: Who are you? ───────────────────────── */
        <div className="flex flex-1 flex-col">
          <div className="mt-8">
            <p className="text-xs font-bold tracking-[0.18em] text-teal">{t('onboarding.step1of2')}</p>
            <h1 className="mt-2 font-serif text-3xl leading-snug">{t('onboarding.nameTitle')}</h1>
            <p className="mt-2 text-sm text-muted">{t('onboarding.nameSub')}</p>
          </div>

          <form
            className="mt-8 grid gap-4"
            onSubmit={(e) => { e.preventDefault(); if (canAdvance) setStep('household') }}
          >
            <Field label={t('onboarding.yourName')}>
              <TextInput
                autoFocus
                value={displayName}
                placeholder={
                  emailHint
                    ? t('common.example', { value: emailHint })
                    : t('onboarding.yourNameHint')
                }
                onChange={(e) => {
                  const next = e.target.value
                  setDisplayName(next)
                  // Prefill friendly name from the first word once, while still empty/matching.
                  const first = next.trim().split(/\s+/).filter(Boolean)[0] ?? ''
                  setFriendlyName((prev) => {
                    const prevFirst = displayName.trim().split(/\s+/).filter(Boolean)[0] ?? ''
                    if (!prev.trim() || prev.trim() === prevFirst) return first
                    return prev
                  })
                }}
              />
            </Field>
            <Field label={t('onboarding.friendlyName')}>
              <TextInput
                value={friendlyName}
                placeholder={t('onboarding.friendlyNameHint')}
                onChange={(e) => setFriendlyName(e.target.value)}
              />
            </Field>
            <p className="text-xs text-muted">{t('onboarding.friendlyNameSub')}</p>
            <Button className="w-full" type="submit" disabled={!canAdvance}>
              {t('onboarding.next')}
            </Button>
          </form>
        </div>
      ) : (
        /* ── Step 2: Household ──────────────────────────── */
        <div className="flex flex-1 flex-col">
          <div className="mt-8">
            <p className="text-xs font-bold tracking-[0.18em] text-teal">{t('onboarding.step2of2')}</p>
            <h1 className="mt-2 font-serif text-3xl leading-snug">
              {t('onboarding.householdTitle', { name: friendlyName.trim() || displayName.trim() })}
            </h1>
            <p className="mt-2 text-sm text-muted">{t('onboarding.householdSub')}</p>
          </div>

          {/* Mode selector: two large cards */}
          <div className="mt-6 grid grid-cols-2 gap-3">
            <ModeCard
              active={mode === 'create'}
              onClick={() => setMode('create')}
              emoji="🏠"
              label={t('onboarding.create')}
              hint={t('onboarding.createHint')}
            />
            <ModeCard
              active={mode === 'join'}
              onClick={() => setMode('join')}
              emoji="🔗"
              label={t('onboarding.join')}
              hint={t('onboarding.joinHint')}
            />
          </div>

          <form
            className="mt-6 grid gap-4"
            onSubmit={(e) => { e.preventDefault(); void submit() }}
          >
            {mode === 'create' ? (
              <Field label={t('onboarding.householdName')}>
                <TextInput
                  autoFocus
                  value={householdName}
                  placeholder={t('onboarding.householdPlaceholder')}
                  onChange={(e) => setHouseholdName(e.target.value)}
                />
              </Field>
            ) : (
              <Field label={t('onboarding.code')}>
                <TextInput
                  autoFocus
                  value={code}
                  maxLength={6}
                  className="uppercase tracking-widest text-center text-xl font-bold"
                  placeholder="ABCDEF"
                  onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
                />
              </Field>
            )}

            {error ? <p className="text-sm text-danger">{error}</p> : null}

            <Button className="w-full" type="submit" disabled={!canSave || busy}>
              {mode === 'create' ? t('onboarding.createAction') : t('onboarding.joinAction')}
            </Button>
          </form>

          {/* Back to step 1 */}
          <button
            type="button"
            className="mt-4 flex items-center gap-1 text-sm text-muted"
            onClick={() => setStep('name')}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 18l-6-6 6-6" />
            </svg>
            {t('common.back')}
          </button>
        </div>
      )}
    </div>
  )
}

/** Small circle indicating current/done step. */
function StepDot({ active, done }: { active: boolean; done: boolean }) {
  if (done) {
    return (
      <div className="flex h-6 w-6 items-center justify-center rounded-full bg-teal">
        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12l5 5L19 7" />
        </svg>
      </div>
    )
  }
  return (
    <div className={`h-6 w-6 rounded-full border-2 transition-colors ${active ? 'border-teal bg-teal' : 'border-line bg-transparent'}`}>
      {active && <div className="h-full w-full rounded-full" />}
    </div>
  )
}

/** Selectable card for create / join mode. */
function ModeCard({
  active, onClick, emoji, label, hint,
}: {
  active: boolean
  onClick: () => void
  emoji: string
  label: string
  hint: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col rounded-2xl border-2 p-4 text-left transition-all ${
        active ? 'border-teal bg-[var(--teal-soft)]' : 'border-line bg-[var(--bg-elevated)]'
      }`}
    >
      <span className="text-2xl">{emoji}</span>
      <span className={`mt-2 text-sm font-semibold ${active ? 'text-teal' : 'text-ink'}`}>{label}</span>
      <span className="mt-0.5 text-xs text-muted leading-snug">{hint}</span>
    </button>
  )
}
