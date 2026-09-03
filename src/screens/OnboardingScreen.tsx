import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Chip, Field, TextInput } from '../components/ui'
import { createHousehold, currentUserId } from '../data/repo'
import { isCloudEnabled } from '../data/supabase'
import { joinHouseholdCloud } from '../data/sync'
import i18n from '../i18n'
import { useApp } from '../state/AppProvider'

export function OnboardingScreen() {
  const { t } = useTranslation()
  const { refreshAuth, user } = useApp()
  const [mode, setMode] = useState<'create' | 'join'>('create')
  const [householdName, setHouseholdName] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const canSave = useMemo(() => {
    if (!displayName.trim()) return false
    if (mode === 'join') return code.trim().length === 6
    return householdName.trim().length > 0
  }, [displayName, householdName, code, mode])

  async function submit() {
    if (!canSave || busy) return
    setError(null)
    setBusy(true)
    const userId = user?.id ?? (await currentUserId())
    if (!userId) {
      setBusy(false)
      return
    }
    const locale = i18n.language.startsWith('en') ? 'en' : 'es'
    try {
      if (mode === 'create') {
        await createHousehold({
          name: householdName.trim(),
          displayName: displayName.trim(),
          locale,
          userId,
        })
      } else {
        if (!isCloudEnabled) {
          setError(t('onboarding.needCloud'))
          setBusy(false)
          return
        }
        await joinHouseholdCloud(code.trim(), displayName.trim(), locale)
      }
      await refreshAuth()
    } catch {
      setError(t('auth.error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="px-5 pb-10 pt-16">
      <h1 className="font-serif text-3xl">{t('onboarding.title')}</h1>
      <p className="mt-2 text-muted">{t('onboarding.sub')}</p>
      <div className="mt-4 flex gap-2">
        <Chip active={mode === 'create'} onClick={() => setMode('create')}>
          {t('onboarding.create')}
        </Chip>
        <Chip active={mode === 'join'} onClick={() => setMode('join')}>
          {t('onboarding.join')}
        </Chip>
      </div>
      <form
        className="mt-6 grid gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <Field label={t('onboarding.yourName')}>
          <TextInput
            value={displayName}
            placeholder={t('onboarding.yourNameHint')}
            onChange={(e) => setDisplayName(e.target.value)}
          />
        </Field>
        {mode === 'create' ? (
          <Field label={t('onboarding.householdName')}>
            <TextInput
              value={householdName}
              placeholder={t('onboarding.householdPlaceholder')}
              onChange={(e) => setHouseholdName(e.target.value)}
            />
          </Field>
        ) : (
          <Field label={t('onboarding.code')}>
            <TextInput
              value={code}
              maxLength={6}
              className="uppercase tracking-widest"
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
    </div>
  )
}
