import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { ReactNode } from 'react'

export function ScreenHeader({
  title,
  fallback = '/more',
  action,
  /** Hide on large screens where the side nav already covers navigation. Default: mobile-only. */
  back = 'mobile',
}: {
  title: string
  fallback?: string
  action?: ReactNode
  back?: boolean | 'mobile'
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const showBack = back === true || back === 'mobile'

  function goBack() {
    const idx = (window.history.state as { idx?: number } | null)?.idx
    if (typeof idx === 'number' && idx > 0) navigate(-1)
    else navigate(fallback)
  }

  return (
    <div className="mb-4 flex items-center gap-1">
      {showBack ? (
        <button
          type="button"
          className={`-ml-2 flex h-11 w-11 shrink-0 items-center justify-center text-teal ${
            back === 'mobile' ? 'lg:hidden' : ''
          }`}
          aria-label={t('common.back')}
          onClick={goBack}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden>
            <path
              d="M15 5 8 12l7 7"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      ) : null}
      <h1 className="min-w-0 flex-1 font-serif text-3xl">{title}</h1>
      {action}
    </div>
  )
}
