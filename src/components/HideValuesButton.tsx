import { useTranslation } from 'react-i18next'
import { usePrefs } from '../state/AppProvider'

/** Circular control matching ViewScopeControl idle styling. */
export function HideValuesButton({ className = '' }: { className?: string }) {
  const { t } = useTranslation()
  const { hideValues, toggleHideValues } = usePrefs()

  return (
    <button
      type="button"
      onClick={toggleHideValues}
      aria-pressed={hideValues}
      aria-label={hideValues ? t('dashboard.showValues') : t('dashboard.hideValues')}
      title={hideValues ? t('dashboard.showValues') : t('dashboard.hideValues')}
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-elevated text-ink transition active:scale-95 ${className}`}
    >
      {hideValues ? <EyeOffIcon /> : <EyeIcon />}
    </button>
  )
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden>
      <path
        d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="2.75" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  )
}

function EyeOffIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden>
      <path
        d="M3.5 3.5l17 17"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M9.9 5.6C10.6 5.4 11.3 5 12 5c6 0 9.5 7 9.5 7a16.6 16.6 0 0 1-3.4 3.9M6.1 6.5A16.4 16.4 0 0 0 2.5 12S6 19 12 19c1.5 0 2.9-.4 4.2-1"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10.1 10.2a2.75 2.75 0 0 0 3.7 3.7"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}
