import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button, Field, TextInput } from '../components/ui'
import { createHousehold, currentUserId } from '../data/repo'
import { db, deleteMeta } from '../data/db'
import { isCloudEnabled, supabase } from '../data/supabase'
import { joinHouseholdCloud } from '../data/sync'
import {
  THEME_PALETTES,
  THEME_SWATCHES,
  type ThemePalette,
} from '../domain/theme'
import i18n from '../i18n'
import { useAuth, usePrefs } from '../state/AppProvider'
import { log, logError } from '../lib/log'

/**
 * First-run setup shown after login when the user has no household yet.
 * Offers two paths: create a new household or join one with a 6-letter code.
 * Visually distinct from the auth screens — warm, step-like, in-app feel.
 */
export function OnboardingScreen() {
  const { t } = useTranslation()
  const { refreshAuth, user } = useAuth()
  const { theme, setTheme, palette, setPalette } = usePrefs()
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
  // Step 2: pick appearance (mode + palette).
  // Step 3: create a household or join one with a code.
  type Step = 'name' | 'theme' | 'household'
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

  const stepIndex = step === 'name' ? 0 : step === 'theme' ? 1 : 2

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col px-6 pb-[calc(40px+var(--safe-bottom))] pt-[calc(48px+var(--safe-top))]">

      {/* ── Top bar: step indicator left, X right ────────── */}
      <div className="flex items-center justify-between">
        {/* Step dots */}
        <div className="flex items-center gap-2">
          <StepDot active={stepIndex === 0} done={stepIndex > 0} />
          <div className="h-px w-6 bg-line" />
          <StepDot active={stepIndex === 1} done={stepIndex > 1} />
          <div className="h-px w-6 bg-line" />
          <StepDot active={stepIndex === 2} done={false} />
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
            <p className="text-xs font-bold tracking-[0.18em] text-teal">{t('onboarding.step1of3')}</p>
            <h1 className="mt-2 font-serif text-3xl leading-snug">{t('onboarding.nameTitle')}</h1>
            <p className="mt-2 text-sm text-muted">{t('onboarding.nameSub')}</p>
          </div>

          <form
            className="mt-8 grid gap-4"
            onSubmit={(e) => { e.preventDefault(); if (canAdvance) setStep('theme') }}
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
                onChange={(e) => setDisplayName(e.target.value)}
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
      ) : step === 'theme' ? (
        /* ── Step 2: Appearance ─────────────────────────── */
        <div className="flex flex-1 flex-col">
          <div className="mt-8">
            <p className="text-xs font-bold tracking-[0.18em] text-teal">{t('onboarding.step2of3')}</p>
            <h1 className="mt-2 font-serif text-3xl leading-snug">{t('onboarding.themeTitle')}</h1>
            <p className="mt-2 text-sm text-muted">{t('onboarding.themeSub')}</p>
          </div>

          <div className="mt-8 grid gap-5">
            <div>
              <p className="text-sm font-semibold">{t('settings.appearance')}</p>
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
            </div>

            <div>
              <p className="text-sm font-semibold">{t('settings.themeColors')}</p>
              <p className="mt-1 text-sm text-muted">{t('settings.themeColorsHint')}</p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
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

            <Button className="w-full" type="button" onClick={() => setStep('household')}>
              {t('onboarding.next')}
            </Button>
          </div>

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
      ) : (
        /* ── Step 3: Household ──────────────────────────── */
        <div className="flex flex-1 flex-col">
          <div className="mt-8">
            <p className="text-xs font-bold tracking-[0.18em] text-teal">{t('onboarding.step3of3')}</p>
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

          {/* Back to theme step */}
          <button
            type="button"
            className="mt-4 flex items-center gap-1 text-sm text-muted"
            onClick={() => setStep('theme')}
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
